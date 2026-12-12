// Places: chains, well-known restaurants, street carts, and the places each client adds themselves.
//
// Every menu item points at a dish model in js/nutrition.js, with the portion and the cooking style
// that place uses. That keeps the numbers grounded: a client adding "Zinger from the corner shop"
// can't invent 120 kcal. Where a chain publishes official values for Pakistan, put them in `official`
// ({ kcal, protein, carbs, fat, source }) and they replace the estimate for that item.
//
// No public database lists every Pakistani restaurant and cart with nutrition, so this list is a
// seed: the big chains, famous local names, and the street-food formats every cart sells from.
// Clients grow it with "Add a place" (stored on the phone now; send to a backend later so every
// client sees places others added).
import { DISH, DISHES, estimate } from './nutrition.js';
import { near, typo } from './fuzzy.js';
// Speed (2026-12-09): the restaurant lists (js/places-*.js, about 1.1 MB) are not part of start-up. In the app they load
// with loadPlaces(): on the first tap, when Food opens and before Muhammad reads a meal. Until then only the chains
// in this file are searchable. Under Node (tests, tools) they load before this module finishes, as before.
let LOCAL_PLACES, UAE_PLACES, ISB_PLACES, LHE_PLACES, KHI_PLACES, KHI2_PLACES, LHE2_PLACES, ISB2_PLACES, PSH_PLACES, ASIAN_PLACES, CHAINS2, CHAIN_ITEMS_MORE, KHI3_PLACES, KHI4_PLACES, LHE4_PLACES, PK2_PLACES, ISB3_PLACES, LHE3_PLACES, DXB2_PLACES, HALAL_PLACES, ISB4_PLACES, KHI5_PLACES, LHE5_PLACES, PSH2_PLACES, ISB3X_PLACES, ISB4X_PLACES, KHI3X_PLACES, KHI4X_PLACES, KHI5X_PLACES, LHE3X_PLACES, LHE4X_PLACES, LHE5X_PLACES, PSH2X_PLACES, ISB5_PLACES, RWP_PLACES;
const PLACE_FILES = () => Promise.all([
  import('./places-local.js').then(m => { ({ LOCAL_PLACES } = m); }),
  import('./places-uae.js').then(m => { ({ UAE_PLACES } = m); }),
  import('./places-isb.js').then(m => { ({ ISB_PLACES } = m); }),
  import('./places-lhe.js').then(m => { ({ LHE_PLACES } = m); }),
  import('./places-khi.js').then(m => { ({ KHI_PLACES } = m); }),
  import('./places-khi2.js').then(m => { ({ KHI2_PLACES } = m); }),
  import('./places-lhe2.js').then(m => { ({ LHE2_PLACES } = m); }),
  import('./places-isb2.js').then(m => { ({ ISB2_PLACES } = m); }),
  import('./places-psh.js').then(m => { ({ PSH_PLACES } = m); }),
  import('./places-asian.js').then(m => { ({ ASIAN_PLACES } = m); }),
  import('./places-chains2.js').then(m => { ({ CHAINS2, CHAIN_ITEMS_MORE } = m); }),
  import('./places-khi3.js').then(m => { ({ KHI3_PLACES } = m); }),
  import('./places-khi4.js').then(m => { ({ KHI4_PLACES } = m); }),
  import('./places-lhe4.js').then(m => { ({ LHE4_PLACES } = m); }),
  import('./places-pk2.js').then(m => { ({ PK2_PLACES } = m); }),
  import('./places-isb3.js').then(m => { ({ ISB3_PLACES } = m); }),
  import('./places-lhe3.js').then(m => { ({ LHE3_PLACES } = m); }),
  import('./places-dxb2.js').then(m => { ({ DXB2_PLACES } = m); }),
  import('./places-halal.js').then(m => { ({ HALAL_PLACES } = m); }),
  import('./places-isb4.js').then(m => { ({ ISB4_PLACES } = m); }),
  import('./places-khi5.js').then(m => { ({ KHI5_PLACES } = m); }),
  import('./places-lhe5.js').then(m => { ({ LHE5_PLACES } = m); }),
  import('./places-psh2.js').then(m => { ({ PSH2_PLACES } = m); }),
  import('./places-isb3x.js').then(m => { ({ ISB3X_PLACES } = m); }),
  import('./places-isb4x.js').then(m => { ({ ISB4X_PLACES } = m); }),
  import('./places-khi3x.js').then(m => { ({ KHI3X_PLACES } = m); }),
  import('./places-khi4x.js').then(m => { ({ KHI4X_PLACES } = m); }),
  import('./places-khi5x.js').then(m => { ({ KHI5X_PLACES } = m); }),
  import('./places-lhe3x.js').then(m => { ({ LHE3X_PLACES } = m); }),
  import('./places-lhe4x.js').then(m => { ({ LHE4X_PLACES } = m); }),
  import('./places-lhe5x.js').then(m => { ({ LHE5X_PLACES } = m); }),
  import('./places-psh2x.js').then(m => { ({ PSH2X_PLACES } = m); }),
  import('./places-isb5.js').then(m => { ({ ISB5_PLACES } = m); }),
  import('./places-rwp.js').then(m => { ({ RWP_PLACES } = m); }),
]);
const UAE_CITIES = new Set(['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Al Ain', 'Ras Al Khaimah', 'Fujairah', 'UAE']);
// In the UAE, the UAE branch of a chain and local UAE places come first; in Pakistan, the reverse.
const nearBoost = (p, myCity) => !myCity ? 0 : p.city === myCity ? 0.8 : UAE_CITIES.has(myCity) === (p.country === 'UAE') ? (p.country === 'UAE' ? 0.6 : 0) : -0.6;

const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, official });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };

// Official values: published by the chain, but for another country's menu (no chain publishes Pakistan
// values yet; the Punjab Food Authority asked them to in 2023). Each says where it's from. Gathered from
// the chains' nutrition pages and PDFs in Nov 2026; re-check the URL before relying on one.
const O = (kcal, protein, carbs, fat, source, url) => ({ kcal, protein, carbs, fat, source, url });
const MCD_SG = 'McDonald\'s Singapore', KFC_UK = 'KFC UK (Nov 2026)';
export const PLACES = [
  // International chains
  { id: 'kfc', name: 'KFC', type: 'Chain', items: [
    I('Zinger Burger', 'zinger_burger', R, O(468, 23, 43, 22, KFC_UK, 'https://www.kfc.co.uk/nutrition-allergens')),
    I('Mighty Zinger', 'mighty_zinger', R), I('Krunch Burger', 'zinger_burger', { ...R, servings: 0.8 }),
    I('Hot & Crispy chicken (1 piece)', 'fried_chicken', R),
    I('Hot Wings (6)', 'wings', R, O(546, 29.4, 22.8, 37.2, KFC_UK + ', 6 × 91 kcal', 'https://www.kfc.co.uk/nutrition-allergens')),
    I('Popcorn chicken (regular)', 'nuggets', R, O(307, 18, 18, 18, KFC_UK, 'https://www.kfc.co.uk/nutrition-allergens')),
    I('Nuggets (6)', 'nuggets', R), I('Fries (regular)', 'fries', R, O(261, 3.1, 38, 9.8, KFC_UK, 'https://www.kfc.co.uk/nutrition-allergens')),
    I('Fries (large)', 'fries', { ...R, servings: 1.5 }), I('Twister / wrap', 'shawarma', R), I('Soft drink (regular)', 'cola', { servings: 1.1 }) ] },
  { id: 'mcdonalds', name: "McDonald's", type: 'Chain', items: [
    I('Big Mac', 'beef_burger', R, O(558, 28, 48, 28, MCD_SG, 'https://www.mcdonalds.com.sg/food-menu/big-mac')),
    I('McChicken', 'chicken_burger', R, O(391, 15, 42, 18, MCD_SG, 'https://www.mcdonalds.com.sg/food-menu/mcchicken')),
    I('McSpicy', 'zinger_burger', R, O(541, 23, 50, 28, MCD_SG, 'https://www.mcdonalds.com.sg/food-menu/mcspicy')),
    I('Double McSpicy', 'mighty_zinger', R, O(833, 38, 66, 46, MCD_SG, 'https://www.mcdonalds.com.sg/food-menu/double-mcspicy')),
    I('Filet-O-Fish', 'chicken_burger', R, O(332, 15, 38, 13, MCD_SG, 'https://www.mcdonalds.com.sg/food-menu/filet-o-fish')),
    I('McNuggets (6)', 'nuggets', R, O(273, 14, 17, 16, MCD_SG, 'https://www.mcdonalds.com.sg/food-menu/chicken-mcnuggets-6pc')),
    I('Fries (small)', 'fries', { ...R, servings: 0.8 }, O(315, 4, 37, 17, MCD_SG, 'https://www.mcdonalds.com.sg/food-menu/french-fries-small')),
    I('Fries (medium)', 'fries', R, O(384, 5, 46, 20, MCD_SG, 'https://www.mcdonalds.com.sg/food-menu/french-fries-medium')),
    I('Fries (large)', 'fries', { ...R, servings: 1.4 }, O(512, 6, 61, 27, MCD_SG, 'https://www.mcdonalds.com.sg/food-menu/french-fries-large')),
    I('Soft drink (medium)', 'cola', { servings: 1.2 }), I('Milkshake', 'milkshake', {}) ] },
  { id: 'hardees', name: "Hardee's", type: 'Chain', items: [
    I('Famous Star with Cheese', 'beef_burger', { ...R, servings: 1.2 }, O(670, 28, 52, 40, "Hardee's USA", 'https://www.hardees.com/menu')),
    I('Beef burger (Thickburger style)', 'beef_burger', { ...R, servings: 1.4 }), I('Chicken fillet burger', 'zinger_burger', R),
    I('Fried chicken (1 piece)', 'fried_chicken', R), I('Curly / regular fries', 'fries', { ...R, servings: 1.2 }) ] },
  { id: 'burgerking', name: 'Burger King', type: 'Chain', items: [
    I('Whopper', 'beef_burger', { ...R, servings: 1.2 }, O(660, 28, 49, 40, 'Burger King USA', 'https://www.bk.com/nutrition')),
    I('Chicken Royale', 'chicken_burger', { ...R, servings: 1.3 }), I('Fries (medium)', 'fries', R) ] },
  { id: 'dominos', name: "Domino's", type: 'Chain', items: [
    I('Pizza slice (medium)', 'pizza_slice', R), I('Pizza slice (large)', 'pizza_slice', { ...R, servings: 1.3 }), I('Whole medium pizza (8 slices)', 'pizza_slice', { ...R, servings: 8 }) ] },
  { id: 'pizzahut', name: 'Pizza Hut', type: 'Chain', items: [
    I('Pan pizza slice (medium)', 'pizza_slice', { ...R, servings: 1.2 }), I('Whole medium pan pizza (6 slices)', 'pizza_slice', { ...R, servings: 7.2 }) ] },
  { id: 'subway', name: 'Subway', type: 'Chain', items: [
    I('Chicken Tikka 6-inch', 'sub_6', R, O(302, 26, 42, 3.7, 'Subway UK', 'https://www.subway.com/en-gb/menunutrition/menu/category/subs/product/chicken-tikka')),
    I('Chicken Tikka Footlong', 'sub_6', { ...R, servings: 2 }, O(605, 51, 84, 7.3, 'Subway UK', 'https://www.subway.com/en-gb/menunutrition/menu/category/subs/product/chicken-tikka')) ] },
  { id: 'dunkin', name: "Dunkin'", type: 'Chain', items: [I('Glazed donut', 'donut', {}, O(240, 4, 33, 11, "Dunkin' USA", 'https://www.dunkindonuts.com/en/menu/nutrition'))] },
  { id: 'krispykreme', name: 'Krispy Kreme', type: 'Chain', items: [I('Original Glazed', 'donut', {}, O(195, 3, 27, 7.9, 'Krispy Kreme UK (2025)', 'https://www.krispykreme.co.uk/allergens-nutrition'))] },
  { id: 'baskin', name: 'Baskin-Robbins', type: 'Chain', items: [I('Ice cream (1 regular scoop, 71 g)', 'ice_cream', { servings: 0.5 }, O(170, 3, 20, 9, 'Baskin-Robbins USA (Pralines n Cream)', 'https://www.baskinrobbins.com/en/nutrition'))] },

  // Pakistani chains (no published nutrition: QK estimates from the closest dish, at restaurant oil levels)
  { id: 'cheezious', name: 'Cheezious', type: 'Chain', items: [I('Crown Crust (slice)', 'cheesy_pizza_slice', { ...R, servings: 1.2 }), I('Stuffed Crust (slice)', 'cheesy_pizza_slice', { ...R, servings: 1.15 }), I('Kabab Bite (slice)', 'cheesy_pizza_slice', R), I('Chicken Fajita (slice)', 'cheesy_pizza_slice', R), I('Peri Peri (slice)', 'cheesy_pizza_slice', R), I('Medium pizza (whole, 6 slices)', 'cheesy_pizza_slice', { ...R, servings: 6 })] },
  { id: 'broadway', name: 'Broadway Pizza', type: 'Chain', items: [I('Dancing Fajita (slice)', 'cheesy_pizza_slice', R), I('Tarzan Tikka (slice)', 'cheesy_pizza_slice', R), I('Mughlai Beast (slice)', 'cheesy_pizza_slice', { ...R, servings: 1.1 })] },
  { id: 'pizzamax', name: 'Pizza Max', type: 'Chain', items: [I('Pizza slice', 'cheesy_pizza_slice', R), I('Creamy Chicken Pasta', 'creamy_pasta', R), I('Creamy Chicken Lasagne', 'lasagna', R)] },
  { id: 'californiapizza', name: 'California Pizza', type: 'Chain', items: [I('Chicken Tikka (slice)', 'cheesy_pizza_slice', R), I('Dynamite / Cheesy Mayo (slice)', 'cheesy_pizza_slice', { ...R, servings: 1.15 })] },
  { id: 'burgerlab', name: 'Burger Lab', type: 'Chain', items: [I('Firehouse', 'zinger_burger', { ...R, servings: 1.3 }), I("Lab's Original", 'beef_burger', R), I('Big Bang', 'beef_burger', { ...R, servings: 1.3 }), I('Chilli Poppers', 'nuggets', R), I('Fries', 'fries', R)] },
  { id: 'ranchers', name: 'Ranchers', type: 'Chain', items: [I('Krunch Burger', 'zinger_burger', R), I('Bronco', 'zinger_burger', { ...R, servings: 1.2 }), I('Mighty Rodeo Beef Burger', 'beef_burger', { ...R, servings: 1.3 })] },
  { id: 'howdy', name: 'Howdy', type: 'Chain', items: [I('Son of a Bun', 'beef_burger', { ...R, servings: 1.4 }), I('Rodeo Glory', 'beef_burger', { ...R, servings: 1.2 }), I('Rango Tango', 'zinger_burger', R), I('Wrangler (pita)', 'shawarma', R)] },
  { id: 'kaybees', name: 'Kaybees', type: 'Chain', items: [I('Zinger Burger', 'zinger_burger', R), I('Double Decker Zinger', 'mighty_zinger', R), I('Crispy Broast (quarter)', 'broast', R), I('Chicken Cheese Burger', 'chicken_burger', { ...R, topping: true })] },
  { id: 'optp', name: 'OPTP', type: 'Chain', items: [I('Fries (regular)', 'fries', R), I('Loaded Nashville / Bomber Fries', 'loaded_fries', R), I('Crispy Wings', 'wings', R), I('Al Arabi Burger', 'shawarma', R), I('Smash Beef', 'beef_burger', R)] },
  { id: 'jj', name: 'Johnny & Jugnu', type: 'Chain', items: [I('Wehshi', 'zinger_burger', { ...R, servings: 1.2 }), I('Johnny Classic', 'beef_burger', R), I('Johnny Crispy', 'zinger_burger', R), I('Fries', 'fries', R)] },
  { id: 'hotnspicy', name: 'Hot n Spicy', type: 'Chain', items: [I('Chicken Bihari Roll', 'paratha_roll', R), I('Malai Cheese Roll', 'paratha_roll', { ...R, servings: 1.15 }), I('Chicken Chutney Roll', 'paratha_roll', R)] },
  { id: 'tooso', name: 'Tooso', type: 'Restaurant', items: [I('Club Sandwich', 'club_sandwich', R), I('Sweet Chilli Burger', 'zinger_burger', R), I('Halwa Puri (2 puri, halwa, cholay)', 'puri', { ...R, servings: 2 }), I('Chicken Karahi', 'chicken_karahi', R)] },

  // Desi restaurants (portions and oil as they usually serve them)
  { id: 'savour', name: 'Savour Foods', type: 'Restaurant', items: [
    I('Pulao Kabab (chicken pulao, 2 shami kebab)', 'chicken_pulao', { ...R, servings: 1.2 }), I('Chicken Pulao Single', 'chicken_pulao', R), I('Shami Kabab', 'shami_kebab', R), I('Zarda', 'zarda', R), I('Raita', 'raita', {}), I('Kheer', 'kheer', {}) ] },
  { id: 'student-biryani', name: 'Student Biryani', type: 'Restaurant', items: [I('Chicken Biryani (single)', 'chicken_biryani', R), I('Chicken Biryani (full)', 'chicken_biryani', { ...R, servings: 1.6 }), I('Plain (sada) biryani', 'chicken_biryani', { ...R, meat: 'less' }), I('Raita', 'raita', {})] },
  { id: 'butt-karahi', name: 'Butt Karahi', type: 'Restaurant', items: [I('Mutton karahi (per person)', 'mutton_karahi', { ...S, servings: 1.5 }), I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.5 }), I('Naan', 'naan', R), I('Roghni naan', 'roghni_naan', R)] },
  { id: 'waris-nihari', name: 'Waris Nihari', type: 'Restaurant', items: [I('Nihari (plate)', 'nihari', S), I('Nalli nihari', 'nihari', { ...S, servings: 1.3 }), I('Khamiri roti / naan', 'naan', R), I('Special lassi', 'sweet_lassi', {})] },
  { id: 'javed-nihari', name: 'Javed Nihari', type: 'Restaurant', items: [I('Special Nalli Nihari', 'nihari', { ...S, servings: 1.3 }), I('Plain Nihari', 'nihari', S), I('Naan', 'naan', R)] },
  { id: 'kababjees', name: 'Kababjees', type: 'Restaurant', items: [I('Seekh kebab', 'seekh_kebab', R), I('Chicken tikka', 'chicken_tikka', R), I('Malai boti', 'chicken_boti', R), I('Reshmi kabab', 'seekh_kebab', R), I('Paratha roll', 'paratha_roll', R)] },
  { id: 'bundu-khan', name: 'Bundu Khan', type: 'Restaurant', items: [I('Chicken leg tikka', 'chicken_tikka', R), I('Beef seekh kebab', 'seekh_kebab', R), I('Chicken karahi', 'chicken_karahi', R), I('Tawa paratha', 'paratha', R), I('Naan', 'naan', R), I('Lassi', 'sweet_lassi', {})] },
  { id: 'monal', name: 'Monal', type: 'Restaurant', items: [I('Mutton karahi', 'mutton_karahi', R), I('Mutton seekh kabab', 'seekh_kebab', R), I('Mutton pulao', 'beef_pulao', R)] },
  { id: 'chaaye-khana', name: 'Chaaye Khana', type: 'Cafe', items: [I('Halwa puri', 'puri', { ...R, servings: 2 }), I('Aloo paratha', 'aloo_paratha', R), I('Chicken qeema', 'qeema', R), I('Peshawari kehwa', 'kehwa', {}), I('Kunafa', 'kunafa', R)] },
  { id: 'cafe-aylanto', name: 'Cafe Aylanto', type: 'Cafe', items: [I('Moroccan Chicken', 'grilled_chicken_meal', R), I('Tarragon Chicken', 'grilled_chicken_meal', { ...R, servings: 1.1 })] },
  { id: 'jade-cafe', name: 'Jade Cafe', type: 'Cafe', items: [I('Grilled Chicken Fillet', 'grilled_chicken_meal', R), I('California Club Sandwich', 'club_sandwich', R), I('Chicken Fettuccine Alfredo', 'creamy_pasta', R)] },
  { id: 'xanders', name: "Xander's", type: 'Cafe', items: [I('Babar Pasta', 'creamy_pasta', R), I('Beef Lasagna', 'lasagna', R)] },
  { id: 'saltnpepper', name: "Salt'n Pepper", type: 'Restaurant', items: [I('Stuffed Chicken Breast', 'grilled_chicken_meal', R), I('Chicken Chow Mein', 'chow_mein', R)] },

  // Every dhaba and cart sells from the same short menu, so these cover the smallest stalls too.
  { id: 'dhaba', name: 'Any dhaba / roadside hotel', type: 'Dhaba', items: [
    I('Daal chana', 'daal_chana', S), I('Daal mash', 'daal_mash', S), I('Chicken karahi', 'chicken_karahi', S), I('Mix sabzi', 'mix_sabzi', S),
    I('Tandoori roti', 'tandoori_roti', {}), I('Paratha', 'paratha', S), I('Chai', 'chai', { servings: 1 }) ] },
  { id: 'nashta', name: 'Halwa puri / nashta shop', type: 'Street', items: [I('Puri', 'puri', S), I('Suji halwa', 'suji_halwa', S), I('Cholay', 'cholay', S), I('Aloo bhujia', 'aloo_matar', S), I('Lassi', 'sweet_lassi', {})] },
  { id: 'bun-kebab-cart', name: 'Bun kebab / anda shami cart', type: 'Street', items: [I('Bun kebab', 'bun_kebab', S), I('Anda shami burger', 'anda_shami_burger', S), I('Chicken burger', 'chicken_burger', S)] },
  { id: 'roll-stall', name: 'Roll and shawarma stall', type: 'Street', items: [I('Chicken paratha roll', 'paratha_roll', S), I('Shawarma', 'shawarma', S), I('Fries', 'fries', S)] },
  { id: 'chaat-cart', name: 'Chaat and gol gappay cart', type: 'Street', items: [I('Gol gappay (6)', 'gol_gappay', S), I('Chana chaat', 'chana_chaat', {}), I('Aloo chaat', 'aloo_chaat', {}), I('Samosa chaat', 'samosa_chaat', S), I('Dahi bhalla', 'dahi_bhalla', S), I('Fruit chaat', 'fruit_chaat', {})] },
  { id: 'samosa-pakora', name: 'Samosa and pakora stall', type: 'Street', items: [I('Samosa', 'samosa', S), I('Pakoray (plate)', 'pakora', S), I('Jalebi', 'jalebi', S)] },
  { id: 'bbq-stall', name: 'BBQ stall', type: 'Street', items: [I('Chicken tikka (leg)', 'chicken_tikka', S), I('Seekh kebab', 'seekh_kebab', S), I('Chicken boti (seekh)', 'chicken_boti', S), I('Chapli kebab', 'chapli_kebab', S)] },
  { id: 'broast-shop', name: 'Broast shop', type: 'Street', items: [I('Broast (quarter)', 'broast', S), I('Fries', 'fries', S), I('Bun', 'bread_slice', { servings: 2 })] },
  { id: 'fry-fish', name: 'Fried fish stall', type: 'Street', items: [I('Lahori fish (portion)', 'fried_fish', S)] },
  { id: 'corn-cart', name: 'Bhutta cart', type: 'Street', items: [I('Bhutta', 'bhutta', {})] },
];

const norm = s => String(s).toLowerCase().replace(/['’]/g, '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** All places: the seed list plus the client's own. */
// One entry per brand: when a chain (CHAINS2) also appears as a city place, the city entry's items are folded into the
// chain (items with official values win, names de-duplicated) and the city entry goes. The same restaurant found by two
// city researchers (same name and city) is merged the same way. Extra items for the original chains are appended.
const key = n => String(n).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\b(the|cafe|café|restaurant|co)\b/g, '').trim();
const mergeItems = (a, b) => { const seen = new Set(a.map(i => key(i.name))); return [...a, ...b.filter(i => !seen.has(key(i.name)) && seen.add(key(i.name)))]; };
function buildPlaces() {
  for (const [id, extra] of Object.entries(CHAIN_ITEMS_MORE)) { const c = PLACES.find(p => p.id === id); if (c) c.items = mergeItems(c.items, extra); }
  const chains = [...PLACES, ...CHAINS2.filter(c => !PLACES.some(p => key(p.name) === key(c.name)))];
  const byChain = new Map(chains.map(c => [key(c.name), c]));
  const out = new Map();
  for (const p of [...LOCAL_PLACES, ...ISB_PLACES, ...ISB2_PLACES, ...ISB3_PLACES, ...LHE_PLACES, ...LHE2_PLACES, ...LHE3_PLACES, ...LHE4_PLACES, ...KHI_PLACES, ...KHI2_PLACES, ...KHI3_PLACES, ...KHI4_PLACES, ...PSH_PLACES, ...ISB4_PLACES, ...KHI5_PLACES, ...LHE5_PLACES, ...PSH2_PLACES, ...ISB3X_PLACES, ...ISB4X_PLACES, ...KHI3X_PLACES, ...KHI4X_PLACES, ...KHI5X_PLACES, ...LHE3X_PLACES, ...LHE4X_PLACES, ...LHE5X_PLACES, ...PSH2X_PLACES, ...ISB5_PLACES, ...RWP_PLACES, ...PK2_PLACES, ...ASIAN_PLACES]) {
    const ch = byChain.get(key(p.name));
    if (ch && CHAINS2.includes(ch)) { ch.items = mergeItems(ch.items, p.items); ch.cities = [...new Set([...(ch.cities || []), p.city])]; continue; }
    const k = key(p.name) + '|' + p.city;
    if (out.has(k)) { const q = out.get(k); if (p.items.length > q.items.length) out.set(k, { ...p, items: mergeItems(p.items, q.items) }); else q.items = mergeItems(q.items, p.items); }
    else out.set(k, p);
  }
  return [...chains, ...out.values()];
}
let ALL = [...PLACES];
// UAE (batches 1–2) and halal chains abroad (UK, USA, Canada, Australia) sit beside the Pakistan list.
let ABROAD = [];
let placesP = null, lastShared = [], placesDone = false;
const placesHooks = [];
/** Loads the full restaurant lists once; resolves when every search sees them. */
export function loadPlaces() {
  return (placesP ||= PLACE_FILES().then(() => {
    ALL = buildPlaces();
    ABROAD = [...UAE_PLACES, ...DXB2_PLACES, ...HALAL_PLACES];
    BASE_WORDS = BASE_NAMES = POST = CITY_NAMES = null; CLOSE.clear(); NAMES.clear(); // search indexes are rebuilt with them
    setSharedPlaces(lastShared);
    placesDone = true;
    for (const f of placesHooks.splice(0)) { try { f(); } catch (e) { console.warn('places', e); } }
  }));
}
export const placesLoaded = () => placesDone;
/** Runs f once the full lists are in (at once if they already are). */
export function onPlacesLoaded(f) { if (placesDone) f(); else placesHooks.push(f); }
// Menus shared with every client (js/menushare.js): photo menus QK approved and restaurants' own numbers. One that names a
// place already in the list (same name; same city, or the list's entry has none) replaces it, its items first.
let SHARED = [], SHADOW = new Set();
export function setSharedPlaces(list = []) {
  lastShared = list;
  SHADOW = new Set();
  SHARED = (list || []).filter(p => p?.items?.length).map(sp => {
    const base = [...ALL, ...ABROAD].find(b => !SHADOW.has(b) && key(b.name) === key(sp.name) && (!sp.city || !b.city || b.city === sp.city || (b.cities || []).includes(sp.city)));
    if (!base) return sp;
    SHADOW.add(base);
    return { ...base, city: base.city || sp.city, items: mergeItems(sp.items, base.items), shared: true, approved: true, verified: sp.verified || base.verified || null, sharedId: sp.id };
  });
}
export const sharedPlaces = () => SHARED;
export const allPlaces = (custom = []) => [...(SHADOW.size ? [...ALL, ...ABROAD].filter(p => !SHADOW.has(p)) : [...ALL, ...ABROAD]), ...SHARED, ...custom.map(p => ({ ...p, type: p.type || 'Added by you', custom: true }))];

/** Nutrition for a menu item: the chain's official numbers if present, else the dish model. */
export function itemNutrition(item) {
  // Another country's official value: precise for that recipe, but Pakistani portions can differ, hence ±10%.
  if (item.official) { const o = item.official; return { kcal: o.kcal, protein: o.protein, carbs: o.carbs, fat: o.fat, fibre: o.fibre || 0, low: Math.round(o.kcal * 0.9 / 10) * 10, high: Math.round(o.kcal * 1.1 / 10) * 10, official: true, source: o.source, url: o.url, parts: { fat: o.fat * 9, meat: 0, rest: o.kcal - o.fat * 9 } }; }
  return estimate({ t: 'dish', id: item.dish }, item.opts);
}

/**
 * Search places and their menus: "kfc zinger", "nagina burger", "butt karahi", "rawalpindi burger".
 * Typo-tolerant ("nagina burgr", "cheezius", "kababjes"): words are matched by sound, not exact spelling.
 * A word can hit the place's name, its city or area, or the item.
 */
export function searchPlaces(q, custom = [], limit = 12, myCity = '') {
  const words = norm(q).split(' ').filter(w => w && !STOP.has(w));
  if (!words.length) return [];
  const out = [];
  // For each query word, the set of menu words it matches, worked out once over the distinct words and kept: the same
  // menu words repeat across hundreds of places, and typing a place or meal searches again on every letter (the
  // place box lagged on QK's phone, 2026-11-30).
  // Words only in places the person added aren't in the built-in list: those are compared directly.
  const hit = (w, list) => { const set = matchSet(w); return list.some(x => set.has(x) || (!BASE_WORDS.has(x) && closeTo(w, x))); };
  const named = (w, list) => { const set = nameSet(w); return list.some(x => set.has(x) || (!BASE_NAMES.has(x) && typo(w, x))); };
  // Items that can match the first word (when it isn't a place or city name): everything else is skipped.
  const P0 = postings(), cand = new Set(); for (const x of matchSet(words[0])) for (const it of P0.get(x) || []) cand.add(it);
  // Built-in places worth a closer look (precomputed index, QK's phone 2026-12-09: voice logging lagged): one whose name
  // or city a word names, or one with an item the first word can match. Every other built-in place can't score, so it's
  // skipped with one lookup instead of comparing every word with its name. Added and shared places are always checked.
  const look = new Set(), PP = placePostings(), OWN = itemOwners();
  for (const w of words) for (const x of nameSet(w)) for (const p of PP.get(x) || []) look.add(p);
  for (const it of cand) for (const p of OWN.get(it) || []) look.add(p);
  for (const p of allPlaces(custom)) {
    if (!p.custom && !p.shared && !look.has(p)) continue;
    const { pw, cw } = placeWords(p);
    // A city typed in full ("peshawar chapli") names the city, not a shop elsewhere called "Peshawari Chapli".
    const placeHit = words.filter(w => named(w, pw) && (!cityNames().has(w) || pw.includes(w))), cityHit = words.filter(w => !placeHit.includes(w) && named(w, cw));
    if (!placeHit.length && !cityHit.length && !p.custom && !p.shared && !(p.items || []).some(it => cand.has(it))) continue;
    const rest = words.filter(w => !placeHit.includes(w) && !cityHit.includes(w));
    if (!placeHit.length && !cityHit.length && !rest.length) continue;
    // When the first word must be on the item, a built-in item can only match if it's one of the first word's items.
    const needFirst = rest[0] === words[0] && !p.custom && !p.shared;
    for (const it of p.items || []) {
      if (!DISH[it.dish] || (needFirst && !cand.has(it))) continue;
      const iw = itemWords(it);
      if (!rest.every(w => hit(w, iw))) continue;
      if (!placeHit.length && !rest.length) continue; // a city alone isn't enough to list every item there
      const exactName = placeHit.filter(w => pw.includes(w)).length;
      out.push({ place: p, item: it, score: placeHit.length * 3 + exactName * 0.5 + cityHit.length * 2.5 + rest.length * 2 - (placeHit.length && !rest.length ? 0.5 : 0) + (p.custom ? 0.3 : 0) + (p.verified ? 0.4 : p.approved ? 0.2 : 0) + nearBoost(p, myCity)
        // A plain cart or dhaba with no city ("Chaat and gol gappay cart") stands for any cart: it wins a tie with one named shop.
        + (!p.city && !p.cities && ['Street', 'Dhaba'].includes(p.type) ? 0.75 : 0)
        // The whole search phrase is the item's own name ("big mac" is McDonald's Big Mac, not a burger at Big Bites).
        + (words.length > 1 && !placeHit.length && ` ${norm(it.name)} `.includes(` ${words.join(' ')} `) ? 3 : 0) });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
const CLOSE = new Map();
let BASE_WORDS = null, BASE_NAMES = null, POST = null;
/** Menu word → the built-in items that use it, so a search only looks at items that can match. */
function postings() {
  if (!POST) { POST = new Map(); for (const p of [...ALL, ...ABROAD]) for (const it of p.items || []) if (DISH[it.dish]) for (const x of itemWords(it)) { let set = POST.get(x); if (!set) POST.set(x, set = new Set()); set.add(it); } }
  return POST;
}
let PLACE_POST = null, OWNERS = null;
/** Place-name or city word → the built-in places that carry it. */
function placePostings() {
  if (!PLACE_POST) { PLACE_POST = new Map(); for (const p of [...ALL, ...ABROAD]) { const { pw, cw } = placeWords(p); for (const x of [...pw, ...cw]) { let set = PLACE_POST.get(x); if (!set) PLACE_POST.set(x, set = new Set()); set.add(p); } } }
  return PLACE_POST;
}
/** Built-in menu item → the built-in places that list it (a chain's item can sit in more than one list). */
function itemOwners() {
  if (!OWNERS) { OWNERS = new Map(); for (const p of [...ALL, ...ABROAD]) for (const it of p.items || []) { let a = OWNERS.get(it); if (!a) OWNERS.set(it, a = []); a.push(p); } }
  return OWNERS;
}
let CITY_NAMES = null;
const cityNames = () => CITY_NAMES || (CITY_NAMES = new Set([...ALL, ...ABROAD].map(p => norm(p.city || '')).filter(Boolean)));
const NAMES = new Map();
/** The built-in place-name and city words this query word matches by name rules (exact, prefix, a typo or two). */
function nameSet(w) {
  if (!BASE_NAMES) { const u = new Set(); for (const p of [...ALL, ...ABROAD]) { const { pw, cw } = placeWords(p); pw.forEach(x => u.add(x)); cw.forEach(x => u.add(x)); } BASE_NAMES = u; }
  let set = NAMES.get(w);
  if (!set) { if (NAMES.size > 2000) NAMES.clear(); set = new Set(); for (const x of BASE_NAMES) if (typo(w, x)) set.add(x); NAMES.set(w, set); }
  return set;
}
const closeTo = (w, x) => x === w || (!GLUED.has(x) && ((w.length >= 3 && x.startsWith(w)) || near(w, x)));
/** The built-in menu words this query word matches (built once over the distinct words, then kept per word). */
function matchSet(w) {
  if (!BASE_WORDS) { const u = new Set(); for (const p of [...ALL, ...ABROAD]) for (const it of p.items || []) if (DISH[it.dish]) for (const x of itemWords(it)) u.add(x); BASE_WORDS = u; }
  let set = CLOSE.get(w);
  if (!set) { if (CLOSE.size > 2000) CLOSE.clear(); set = new Set(); for (const x of BASE_WORDS) if (closeTo(w, x)) set.add(x); CLOSE.set(w, set); }
  return set;
}
const STOP = new Set(['the', 'from', 'at', 'se', 'ka', 'ki', 'ke', 'wala', 'wali', 'of', 'in', 'mein']);
// The words of each place and menu item, worked out once and kept (re-made if the name is edited). Reading a spoken
// meal searches every place for every phrase, so this is what keeps "2 roti and daal" quick on a phone.
const PLACE_WORDS = new WeakMap(), ITEM_WORDS = new WeakMap();
// Two menu words glued together match only exactly ("pepsi coke" glued is not a typo of "pancakes", QK's phone 2026-11-30).
const GLUED = new Set();
function placeWords(p) {
  const k = `${p.name}|${p.city || ''}|${p.area || ''}`; let v = PLACE_WORDS.get(p);
  if (!v || v.k !== k) PLACE_WORDS.set(p, v = { k, pw: norm(p.name).split(' '), cw: norm([p.city, p.area].filter(Boolean).join(' ')).split(' ').filter(Boolean) });
  return v;
}
function itemWords(it) {
  const k = `${it.name}|${it.dish}`; let v = ITEM_WORDS.get(it);
  if (!v || v.k !== k) { const iw0 = norm(it.name + ' ' + DISH[it.dish].name + ' ' + DISH[it.dish].alias).split(' '); const glued = iw0.slice(1).map((x, i) => iw0[i] + x); glued.forEach(x => GLUED.add(x)); ITEM_WORDS.set(it, v = { k, iw: [...iw0, ...glued] }); } // "bigmac" = "big mac"
  return v.iw;
}

/** Closest dish models for a new menu item a client is adding ("chicken cheese burger" → burgers). */
// Ranks by how many of the words match, so extra words ("cheese", "special") don't hide the right family.
export function suggestDish(name, n = 5) {
  // Whole words, matched by sound ("parathe" = paratha, "nahari" = nihari), not letters inside other words: "two
  // parathe" used to suggest karak chai (QK's phone, 2026-11-30).
  const words = norm(name).split(' ').filter(w => w.length > 2);
  if (!words.length) return [];
  return DISHES.map(d => {
    const hay = norm(d.name + ' ' + d.alias).split(' ').filter(Boolean);
    const hits = words.filter(w => hay.some(x => x === w || near(w, x) || (w.length >= 4 && x.startsWith(w)))).length;
    return { d, score: hits - hay.length / 500 };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, n).map(x => x.d);
}

if (typeof window === 'undefined') await loadPlaces();
