// Pakistan's other cities, batch 2 (Peshawar first). Researched 30 Nov 2026 from Zarrasha's Peshawar food guides (area guides,
// Namak Mandi, halwa puri, fish, broast, nihari, bakeries, cafés, Hayatabad Food Street and single-restaurant menu pages, which
// take items from the restaurants' public listings), Wanderlog's Khyber Pakhtunkhwa lists (restaurants, cheap eats), and for
// Faisalabad the menupoint.pk and pakistantruth.com restaurant lists. Each item is a QK estimate from the closest dish model
// unless it has `official` values (none here: no restaurant in this file publishes nutrition). Places marked `check` were weakly
// sourced (a name in a directory list with no menu, or a branch the source itself says to confirm) or possibly closed.
// Portions follow places-psh.js: Peshawari chapli kabab ≈ 1.3 kebabs; Peshawari naan ≈ 1.3; "½ kg karahi" ≈ 1.8 katoris;
// fish sold by the kilo, ½ kg fried ≈ 2.7 portions; a full sajji or chargha = 2 halves; pizzas counted in slices.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const O = (kcal, protein, carbs, fat, source, url) => ({ kcal, protein, carbs, fat, source, url });
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const Z = (slug) => `https://www.zarrasha.com/${slug}/`;
const WL_KP = 'https://wanderlog.com/list/geoCategory/206820';
const WL_KP_CHEAP = 'https://wanderlog.com/list/geoCategory/192734/best-cheap-eats-in-khyber-pakhtunkhwa-province';
const C = 'Peshawar';
const CHECK = { check: true };

// Reusable item sets for shops of the same kind
const NAAN = I('Naan', 'naan', { servings: 1.3 });
const KARAHI_HALF = (name = 'Mutton karahi (½ kg)') => I(name, 'mutton_karahi', { ...S, servings: 1.8 });
const FISH = () => [I('Fried fish (½ kg)', 'fried_fish', { ...S, servings: 2.7 }), I('Grilled / BBQ fish (½ kg)', 'grilled_fish', { ...S, servings: 2 }),
  I('Fish (per portion)', 'fried_fish', S), NAAN, I('Raita', 'raita')];
const BAKERY = () => [I('Cake slice', 'cake_slice'), I('Pastry', 'pastry'), I('Cream roll', 'cream_roll'), I('Mithai (per piece)', 'mithai'),
  I('Chicken patties', 'patties'), I('Cake rusk (2)', 'cake_rusk')];

export const PK2_PLACES = [
  // ── PESHAWAR: old city (Namak Mandi, Qissa Khwani, Shoba Bazaar, Chowk Nasir Khan) ──
  P('pk2-psh-peshawari-tikka-karahi', 'Peshawari Tikka Karahi Shop', C, 'Mohalla Jangi, Namak Mandi', Z('namak-mandi-peshawar-food-guide'), [
    I('Namkeen dumba tikka (per seekh)', 'lamb_tikka', { ...S, servings: 0.5 }), I('Mutton tikka (½ kg)', 'lamb_tikka', { ...S, servings: 1.5 }),
    I('White mutton karahi (½ kg)', 'white_karahi', { ...S, servings: 1.8 }), KARAHI_HALF('Dumba karahi (½ kg)'), NAAN, I('Kehwa', 'kehwa')]),
  P('pk2-psh-lal-chapoor-roast', 'Lal Chapoor Roast Hotel (rosh)', C, 'Karkhano Market', Z('namak-mandi-peshawar-food-guide'), [
    I('Rosh (mutton with potatoes, plate)', 'mutton_rosh', S), I('Rosh (½ kg, sharing)', 'mutton_rosh', { ...S, servings: 2 }),
    I('Namkeen gosht', 'dampukht', S), NAAN]),
  P('pk2-psh-kissan-khalis', 'Kissan Khalis Foods', C, 'Chowk Nasir Khan', Z('halwa-puri-in-peshawar'), [
    I('Halwa puri plate', 'halwa_puri', S), I('Katlama (layered fried bread)', 'puri', { ...S, servings: 2 }), I('Channa (katori)', 'cholay', S),
    I('Extra puri', 'puri', S), I('Chai', 'chai')]),
  P('pk2-psh-moti-mahal', 'Moti Mahal Sweets & Bakers', C, 'Eidgah Road; Bismillah Market, Phase 4 Hayatabad', Z('halwa-puri-in-peshawar'), [
    I('Weekend halwa puri plate', 'halwa_puri', S), I('Gulab jamun (2)', 'gulab_jamun', { servings: 2 }), I('Mithai (per piece)', 'mithai'),
    I('Cake slice', 'cake_slice'), I('Chicken patties', 'patties')]),
  P('pk2-psh-rehman-gul-chawal', 'Rehman Gul Chawal', C, 'Shoba Bazaar, near Qissa Khwani', Z('rehman-gul-chawal-peshawar'), [
    I('Peshawari chawal with beef (plate)', 'beef_pulao', S), I('Chawal with extra meat', 'beef_pulao', { ...S, servings: 1.3 }),
    I('Channay (side)', 'cholay', { ...S, servings: 0.5 }), I('Raita', 'raita'), I('Salad', 'salad')]),
  P('pk2-psh-laziz-chawal', 'Laziz Chawal House', C, 'Railway Road, Shoba Bazaar', Z('laziz-chawal-peshawar'), [
    I('Chawal (pulao) with beef', 'beef_pulao', S), I('Rice with curry', 'plain_rice', { servings: 1.5 }), I('Curry (side)', 'aloo_gosht', { ...S, servings: 0.5 }),
    I('Cold drink', 'cola')]),

  // ── PESHAWAR: University Road, Tehkal, University Town, Abdara ──
  P('pk2-psh-shiraz-abdara', 'Shiraz Restaurant (Abdara Road)', C, 'Abdara Road / Abdara Chowk, University Town', Z('shiraz-restaurant-peshawar'), [
    I('Mutton Shinwari karahi (½ kg)', 'mutton_karahi', { ...S, servings: 1.8 }), I('Mutton handi', 'mutton_qorma', R), I('Dumba karahi tikka', 'lamb_tikka', S),
    I('Chapli kabab', 'chapli_kebab', { ...S, servings: 1.3 }), I('Chicken matka biryani', 'chicken_biryani', R), I('Afghani boti (seekh)', 'chicken_boti', R),
    I('Reshmi kebab (2)', 'reshmi_kebab', R), I('Roghni naan', 'roghni_naan')]),
  P('pk2-psh-basha-istanbul', 'Basha Istanbul', C, 'Main University Road, Tehkal', Z('basha-istanbul-peshawar'), [
    I('Adana kebab', 'koobideh_kebab', { ...R, servings: 1.5 }), I('Lamb shish tikka', 'lamb_tikka', R), I('Mixed mezze (hummus, mutabbal)', 'hummus', { servings: 1.5 }),
    I('Falafel (piece)', 'falafel'), I('Chicken pide', 'pide'), I('Doner wrap', 'doner_kebab'), I('Cheese kunafa', 'kunafa', { servings: 1.5 })]),
  P('pk2-psh-peezee', 'PeeZee', C, 'University Road, Tehkal', Z('peezee-peshawar'), [
    I('PZ Xtreme pizza (slice)', 'cheesy_pizza_slice'), I('Behari Kabaab pizza (slice)', 'cheesy_pizza_slice'), I('Crispy Tikka pizza (slice)', 'cheesy_pizza_slice'),
    I('Hot wings (6)', 'wings'), I('BBQ loaded fries', 'loaded_fries'), I('Behari spin roll', 'paratha_roll'), I('PeeZee pasta', 'creamy_pasta')]),
  P('pk2-psh-kaldis', "Kaldi's Cafe and Grill", C, '1st Floor, Zaad Plaza, Abdara Road, Tehkal', Z('kaldis-cafe-and-grill'), [
    I('Big Boy burger', 'beef_burger'), I('Chicken steak with mushroom sauce', 'steak'), I('Nachos', 'nachos'), I('Loaded fries', 'loaded_fries'),
    I('Pasta', 'creamy_pasta'), I('Brownie', 'brownie'), I('Cappuccino', 'cappuccino')]),
  P('pk2-psh-pizza-box', 'Pizza Box (University Town)', C, 'Spogmay Plaza, University Road, University Town', Z('pizza-box-peshawar'), [
    I('Creamy Melt pizza (slice)', 'cheesy_pizza_slice'), I('Chicken Fajita Supreme (slice)', 'pizza_slice'), I('Crown Crust pizza (slice)', 'cheesy_pizza_slice'),
    I('Cheese sticks', 'garlic_bread', { servings: 2 }), I('Wings (4)', 'wings', { servings: 0.67 }), I('Pizza fries', 'loaded_fries')]),
  P('pk2-psh-university-tikka-hut', 'University Tikka Hut', C, 'Jamrud Road, opposite Islamia College', Z('restaurants-university-road-university-town-peshawar'), [
    I('Chicken tikka (leg)', 'chicken_tikka', S), I('Mutton tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }), I('Seekh kebab', 'seekh_kebab', S),
    I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 }), NAAN], CHECK),
  P('pk2-psh-peshawar-tea-house', 'Peshawar Tea House', C, 'Tehkal', Z('cafes-in-peshawar'), [
    I('Doodh patti chai', 'chai'), I('Paratha', 'paratha', S), I('Anda paratha', 'anda_paratha', S), I('Cake rusk (2)', 'cake_rusk')], CHECK),
  P('pk2-psh-chitral-haleem', 'Chitral Haleem Point', C, 'Tehkal', Z('famous-nihari-in-peshawar'), [
    I('Haleem (bowl)', 'haleem', S), I('Beef nihari', 'nihari', S), I('Chicken nihari', 'nihari', { ...S, servings: 0.9 }), I('Chana', 'cholay', S), NAAN]),
  P('pk2-psh-macaron-bakers', 'Macaron Bakers', C, 'University Road, Tehkal', Z('cafes-in-peshawar'), [
    I('Cake slice', 'cake_slice'), I('Pastry', 'pastry'), I('Macarons (3)', 'macarons'), I('Cupcake', 'cupcake')], CHECK),
  P('pk2-psh-bata-kulfi', 'Bata Kulfi', C, 'University Town', Z('cafes-in-peshawar'), [
    I('Kulfi', 'kulfi'), I('Kulfi falooda', 'falooda'), I('Kulfi (2)', 'kulfi', { servings: 2 })], CHECK),
  P('pk2-psh-p2p1-moroso', 'P2P1 Moroso', C, 'GT Road, University Town', WL_KP, [
    I('Pizza (slice)', 'cheesy_pizza_slice'), I('Chicken shawarma', 'shawarma'), I('Zinger burger', 'zinger_burger'), I('Wings (6)', 'wings'), I('Fries', 'fries')], CHECK),
  P('pk2-psh-get-together', 'Get Together (formerly Taste in Train)', C, 'Alhaj Tower, University Road, Jahangir Abad', WL_KP, [
    I('Specialty pizza (slice)', 'cheesy_pizza_slice'), I('Zinger burger', 'zinger_burger'), I('Fries', 'fries')], CHECK),
  P('pk2-psh-aroma-coffee', 'Aroma Coffee & Tea', C, 'Spogmai Plaza, University Road', Z('restaurants-university-road-university-town-peshawar'), [
    I('Cappuccino', 'cappuccino'), I('Latte', 'latte'), I('Doodh patti chai', 'chai'), I('Brownie', 'brownie')], CHECK),

  // ── PESHAWAR: Saddar, Cantt, Shami Road, Bashirabad ──
  P('pk2-psh-haleem-ghar', 'Haleem Ghar (Saddar)', C, 'Mall Road, Peshawar Cantt (also GT Road, Warsak Road)', Z('haleem-ghar-peshawar'), [
    I('Beef haleem (bowl)', 'haleem', S), I('Chicken haleem (bowl)', 'haleem', { ...S, servings: 0.9 }), I('Beef nihari', 'nihari', S),
    I('Maghaz nihari', 'nihari', { ...S, servings: 1.3 }), I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 }), I('Sajji (quarter)', 'sajji', S),
    I('Malai boti (seekh)', 'chicken_boti', S), NAAN]),
  P('pk2-psh-sanan-murgh-cholai', 'Sanan Murgh Cholai & Karachi Nihari', C, 'Peshawar Cantt', Z('famous-nihari-in-peshawar'), [
    I('Murgh cholay', 'cholay', { ...S, servings: 1.3 }), I('Karachi nihari', 'nihari', S), I('Naan', 'naan'), I('Paratha', 'paratha', S)], CHECK),
  P('pk2-psh-jani-broast', 'Jani Broast', C, 'Mall Tower, Mall Road, Cantt', Z('broast-in-peshawar'), [
    I('Broast (quarter)', 'broast'), I('Broast (half)', 'broast', { servings: 2 }), I('Fries', 'fries'), I('Chicken tikka (leg)', 'chicken_tikka', S), I('Bun', 'bread_slice', { servings: 1.5 })]),
  P('pk2-psh-albaik', 'AlBaik Peshawar', C, 'Shami Road, Bashirabad (near Garrison Park)', Z('broast-in-peshawar'), [
    I('Injected broast (quarter)', 'broast'), I('Injected broast (half)', 'broast', { servings: 2 }), I('Garlic sauce (tub)', 'toum', { servings: 0.5 }),
    I('Fries', 'fries'), I('Bun', 'bread_slice', { servings: 1.5 })]),
  P('pk2-psh-salt-and-lamb', 'Salt & Lamb', C, 'Sher Khan Road, Bashirabad (Food Court area)', Z('salt-and-lamb-peshawar-menu'), [
    I('Kabuli pulao', 'kabuli_pulao', R), I('Chicken white handi', 'white_karahi', R), I('Afghani beef tikka', 'lamb_tikka', { ...R, servings: 0.8 }),
    I('Reshmi kebab (2)', 'reshmi_kebab', R), I('Peppercorn steak', 'steak'), I('Finger fish', 'fried_fish'), I('Alfredo pasta', 'creamy_pasta'), I('Roghni naan', 'roghni_naan')]),
  P('pk2-psh-khabbay-ki-sajji', 'Khabbay Ki Sajji', C, 'Cravings Food Park, Shami Road (opp. Garrison Park)', Z('khabbay-ki-sajji-peshawar-menu-delivery'), [
    I('Sajji (half, with Arabian rice)', 'sajji', { ...S, servings: 2 }), I('Full sajji', 'sajji', { ...S, servings: 4 }), I('Peri peri sajji (half)', 'sajji', { ...S, servings: 2 }),
    I('Arabian rice (plate)', 'chicken_mandi', { servings: 0.6 }), I('Chicken makhni handi', 'butter_chicken', R), I('Malai boti (seekh)', 'chicken_boti', S),
    I('Kalonji / roghni naan', 'roghni_naan')]),
  P('pk2-psh-peri-peri', 'Peri-Peri', C, 'Bashirabad (Abdara Road side)', WL_KP_CHEAP, [
    I('Three cheese chicken', 'grilled_chicken_meal'), I('Grilled chicken strips with rice', 'grilled_chicken_meal'), I('Alfredo pasta', 'creamy_pasta'),
    I('Peri peri chicken (quarter)', 'peri_peri_chicken')], CHECK),
  P('pk2-psh-green-olive', "The Green Olive's Restaurant", C, 'Garrison Park, near Shami Road, Bashirabad', WL_KP, [
    I('Buffet (one plate of mains)', 'chicken_karahi', { ...R, servings: 1.5 }), I('Buffet salads', 'salad'), I('Pizza (slice)', 'pizza_slice'), I('Buffet dessert (kheer)', 'kheer')], CHECK),
  P('pk2-psh-burning-brownie', 'Burning Brownie', C, 'Sher Khan Road, Bashirabad', Z('cafes-in-peshawar'), [
    I('Brownie', 'brownie'), I('Brownie (dessert box, 2)', 'brownie', { servings: 2 }), I('Lava cake', 'lava_cake')], CHECK),
  P('pk2-psh-fort-continental', 'Fort Continental', C, 'Firdous Chowk / Shahi Bagh', Z('restaurants-open-near-me-in-peshawar'), [
    I('Chicken karahi (half)', 'chicken_karahi', { ...R, servings: 2 }), I('Chicken tikka (leg)', 'chicken_tikka', R), I('Grilled chicken with rice', 'grilled_chicken_meal'),
    I('Chicken chow mein', 'chow_mein'), NAAN], CHECK),
  P('pk2-psh-jallundhar-sweets', 'Jallundhar Sweets & Bakers', C, 'Saddar', Z('bakeries-in-peshawar'), [
    I('Mithai (per piece)', 'mithai'), I('Gulab jamun (2)', 'gulab_jamun', { servings: 2 }), I('Cake slice', 'cake_slice'), I('Samosa', 'samosa', S), I('Chicken patties', 'patties')], CHECK),
  P('pk2-psh-honey-bee', 'Honey Bee Bakers', C, 'Saddar', Z('bakeries-in-peshawar'), BAKERY(), CHECK),

  // ── PESHAWAR: Ring Road, Achini, Karkhano, Jamrud Road ──
  P('pk2-psh-sheen-tikka', 'Sheen Tikka Spot & Restaurant', C, 'Ring Road, opposite Hayatabad toll plaza', Z('sheen-tikka-restaurant-peshawar-hayatabad'), [
    I('Chicken tikka (leg)', 'chicken_tikka', S), KARAHI_HALF(), I('Balochi chicken sajji (half)', 'sajji', { ...S, servings: 2 }),
    I('Dumpukht (portion)', 'dampukht', S), I('Fried fish (½ kg)', 'fried_fish', { ...S, servings: 2.7 }), NAAN]),
  P('pk2-psh-musafar-fish-point', 'Musafar Fish Point', C, 'Ring Road near Kabutar Chowk (Pakha Ghulam)', Z('musafar-fish-point-peshawar'), [
    I('Grilled silver fish (½ kg)', 'grilled_fish', { ...S, servings: 2 }), I('Fried fish (½ kg)', 'fried_fish', { ...S, servings: 2.7 }),
    I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 }), I('Balochi sajji (quarter)', 'sajji', S), I('Kabuli pulao', 'kabuli_pulao', S), NAAN]),
  P('pk2-psh-hakeem-khan-shinwari', 'Hakeem Khan Shinwari Tikka', C, 'Ring Road, near Jameel Chowk', Z('restaurants-in-peshawar'), [
    I('Shinwari mutton karahi (½ kg)', 'mutton_karahi', { ...S, servings: 1.8 }), I('Namkeen tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }),
    I('Mutton chops (2)', 'mutton_chops', { ...S, servings: 2 }), NAAN]),
  P('pk2-psh-dadin-shinwari', 'Dadin Shinwari Restaurant', C, 'Ring Road, near Jameel Chowk', Z('restaurants-in-peshawar'), [
    I('Shinwari mutton karahi (½ kg)', 'mutton_karahi', { ...S, servings: 1.8 }), I('Namkeen tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }),
    I('Dumpukht (portion)', 'dampukht', S), NAAN], CHECK),
  P('pk2-psh-shinwari-karahi-kameen', 'Shinwari Karahi Tikka (Hajji Kameen Khan)', C, 'Karkhano Market', Z('restaurants-open-near-me-in-peshawar'), [
    I('Shinwari mutton karahi (½ kg)', 'mutton_karahi', { ...S, servings: 1.8 }), I('Namkeen tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }),
    I('Lamb chops (2)', 'mutton_chops', { ...S, servings: 2 }), NAAN]),
  P('pk2-psh-afghan-darbar', 'Afghan Darbar Restaurant', C, 'Near Hayatabad toll plaza', Z('restaurants-open-near-me-in-peshawar'), [
    I('Kabuli pulao', 'kabuli_pulao', S), I('Kabuli pulao (large)', 'kabuli_pulao', { ...S, servings: 1.5 }), I('Afghani tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }),
    I('Mutton karahi (½ kg)', 'mutton_karahi', { ...S, servings: 1.8 }), I('Afghani naan', 'naan', { servings: 1.5 })]),
  P('pk2-psh-afghan-pulao-ghar', 'Afghan Pulao Ghar', C, 'Peshawar', Z('restaurants-in-peshawar'), [
    I('Kabuli pulao', 'kabuli_pulao', S), I('Kabuli pulao (large)', 'kabuli_pulao', { ...S, servings: 1.5 }), I('Salad', 'salad')], CHECK),
  P('pk2-psh-kabuli-pulao-house', 'Kabuli Pulao House', C, 'Peshawar', Z('restaurants-in-peshawar'), [
    I('Kabuli pulao', 'kabuli_pulao', S), I('Kabuli pulao (large)', 'kabuli_pulao', { ...S, servings: 1.5 }), I('Raita', 'raita')], CHECK),
  P('pk2-psh-brookie', 'Brookie', C, 'Main Ring Road, Achini Payan', Z('cafes-in-peshawar'), [
    I('Brookie (brownie-cookie bar)', 'brownie', { servings: 1.2 }), I('Chocolate chip cookie', 'chocolate_chip_cookie'), I('Brownie', 'brownie')], CHECK),
  P('pk2-psh-tayyab-jan-fish', 'Tayyab Jan Fish Center', C, 'Ring Road, Ashrafia Colony', Z('fish-restaurants-near-me-peshawar'), FISH(), CHECK),
  P('pk2-psh-foji-fish', 'Foji Fish Center', C, 'Ring Road, Ashrafia Colony', Z('fish-restaurants-near-me-peshawar'), FISH(), CHECK),

  // ── PESHAWAR: Hayatabad (Food Street Phase 6, Phase 1–4) ──
  P('pk2-psh-almaidah-hayatabad', 'Almaidah (Hayatabad)', C, 'Zangal Market, F-8 Phase 6, Hayatabad (cafe branch Phase 4)', Z('almaidah-restaurant-hayatabad-menu'), [
    I('Chicken malai boti (seekh)', 'chicken_boti', R), I('Special BBQ platter (per person)', 'mixed_grill', { servings: 0.6 }), I('Chicken karahi (half)', 'chicken_karahi', { ...R, servings: 2 }),
    I('Chicken white handi', 'white_karahi', R), I('Special Kabuli pulao', 'kabuli_pulao', R), I('Chicken corn soup', 'corn_soup'),
    I('Chicken manchurian with rice', 'manchurian'), I('Roghni naan', 'roghni_naan')]),
  P('pk2-psh-khwandona', 'Khwandona Restaurant', C, 'Hayatabad Food Street, Street 4, Phase 6', Z('hayatabad-food-street-phase-6'), [
    I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 }), KARAHI_HALF(), I('Seekh kebab', 'seekh_kebab', S), I('Chicken tikka (leg)', 'chicken_tikka', S), NAAN]),
  P('pk2-psh-shinwari-bannu', 'Shinwari & Bannu Restaurant', C, 'Hayatabad Food Street, Phase 6', Z('hayatabad-food-street-phase-6'), [
    I('Kabuli pulao', 'kabuli_pulao', S), I('Bannu beef pulao', 'beef_pulao', S), I('Penda (bread soaked in meat broth)', 'aloo_gosht', { ...S, servings: 1.5 }),
    I('Namkeen tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 })]),
  P('pk2-psh-rolling-joint', 'The Rolling Joint', C, 'Hayatabad Food Street, Phase 6', Z('hayatabad-food-street-phase-6'), [
    I('Peshawari roll (seekh kabab, chutney)', 'paratha_roll'), I('Lahori / Karachi roll', 'paratha_roll'), I('Two rolls', 'paratha_roll', { servings: 2 })]),
  P('pk2-psh-harveys', 'Harveys', C, 'Hayatabad Food Street, Phase 6', Z('hayatabad-food-street-phase-6'), [
    I('Beef burger', 'beef_burger'), I('Zinger burger', 'zinger_burger'), I('Pizza (slice)', 'cheesy_pizza_slice'), I('Nachos', 'nachos'), I('Pizza paratha', 'paratha', { ...S, servings: 1.5 })]),
  P('pk2-psh-cow-abunga', 'Cow Abunga', C, 'Street 1, Food Street, Phase 6 Hayatabad', Z('cow-abunga-menu-peshawar'), [
    I('The Goat (triple beef, three cheeses)', 'beef_burger', { servings: 1.6 }), I('Meat Gun Junior', 'beef_burger', { servings: 0.7 }),
    I('The Mighty Zigzag (two zinger patties)', 'mighty_zinger'), I('Wanted (grilled chicken burger)', 'chicken_burger'),
    I('Crown Crust pizza (slice)', 'cheesy_pizza_slice'), I('Zinger wrap', 'chicken_wrap'), I('Loaded fries', 'loaded_fries'), I('Wings (6)', 'wings')]),
  P('pk2-psh-street-food-bazaar', 'Street Food Bazaar', C, 'Ameer Hamza Market, Phase 6 Hayatabad', Z('hayatabad-food-street-phase-6'), [
    I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 }), I('Chicken tikka (leg)', 'chicken_tikka', S), I('Zinger burger', 'zinger_burger'),
    I('Club sandwich', 'club_sandwich'), I('Paratha roll', 'paratha_roll')]),
  P('pk2-psh-orakzai-bbq', 'Orakzai Bar B Q Corner', C, 'Ameer Hamza Market, Phase 6 Hayatabad', Z('hayatabad-food-street-phase-6'), [
    I('Chicken BBQ (tikka leg)', 'chicken_tikka', S), I('Seekh kebab', 'seekh_kebab', S), I('Beef tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }),
    I('Kabuli pulao', 'kabuli_pulao', S), I('Kulcha naan', 'kulcha')]),
  P('pk2-psh-quetta-chaye', 'Quetta Chaye', C, 'Hayatabad Food Street, Phase 6', Z('cafes-in-peshawar'), [
    I('Karak chai', 'karak_chai'), I('Paratha', 'paratha', S), I('Egg paratha', 'anda_paratha', S)]),
  P('pk2-psh-arabian-chickn', "Arabian Chick'N", C, 'Muhammad Zai Market, Phase 4 Hayatabad (also Gulbahar)', Z('broast-in-peshawar'), [
    I('Arabian fried chicken (quarter)', 'broast'), I('Fried chicken piece', 'fried_chicken'), I('Wings (6)', 'wings'), I('Pizza (slice)', 'pizza_slice'), I('Fries', 'fries')]),
  P('pk2-psh-crispy-chicken', 'Crispy Chicken', C, 'F-8, Phase 6 Hayatabad', Z('broast-in-peshawar'), [
    I('Crispy chicken (quarter)', 'broast'), I('Zinger burger', 'zinger_burger'), I('Fries', 'fries')], CHECK),
  P('pk2-psh-noor-tikkah', 'Noor Tikkah Corner', C, 'Hayatabad', Z('food-delivery-nasir-bagh-road'), [
    I('Chicken tikka (leg)', 'chicken_tikka', S), I('Chicken tikka (chest)', 'chicken_tikka_chest', S), I('Seekh kebab', 'seekh_kebab', S), NAAN], CHECK),
  P('pk2-psh-cafe-ottimo', 'Cafe Ottimo', C, 'Deans Heights, Phase 2 Hayatabad', Z('restaurants-in-hayatabad-peshawar'), [
    I('Grilled chicken meal', 'grilled_chicken_meal'), I('Creamy pasta', 'creamy_pasta'), I('Club sandwich', 'club_sandwich'), I('Cappuccino', 'cappuccino')], CHECK),
  P('pk2-psh-panjsher', 'Panjsher Restaurant', C, 'Phase 1 Hayatabad', Z('restaurants-in-hayatabad-peshawar'), [
    I('Kabuli pulao', 'kabuli_pulao', S), I('Afghani tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }), I('Mutton karahi (½ kg)', 'mutton_karahi', { ...S, servings: 1.8 }),
    I('Afghani naan', 'naan', { servings: 1.5 })], CHECK),
  P('pk2-psh-al-maza-bbq', 'Al-Maza BBQ & Restaurant', C, 'Phase 4 Hayatabad', Z('restaurants-in-hayatabad-peshawar'), [
    I('Chicken tikka (leg)', 'chicken_tikka', S), I('Malai boti (seekh)', 'chicken_boti', S), I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 }), NAAN], CHECK),
  P('pk2-psh-golden-flour', 'Golden Flour Bakery', C, 'Hayatabad', Z('bakeries-in-peshawar'), BAKERY(), CHECK),
  P('pk2-psh-shish-mahal', 'Shish Mahal Bakers', C, 'Hayatabad', Z('bakeries-in-peshawar'), BAKERY(), CHECK),

  // ── PESHAWAR: Gulbahar, Dalazak Road, GT Road, Warsak Road, Charsadda Road ──
  P('pk2-psh-peshawar-grill-charga', 'Peshawar Grill and Charga House', C, 'Ishrat Cinema Road, Gulbahar', Z('peshawar-grill-charga-house-gulbahar'), [
    I('Special chargha (half)', 'chargha', S), I('Special chargha (whole)', 'chargha', { ...S, servings: 2 }), I('Chicken tikka (leg)', 'chicken_tikka', S),
    I('Seekh kebab', 'seekh_kebab', S), I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 }), I('Chicken handi', 'chicken_handi', S), NAAN]),
  P('pk2-psh-foodies-lounge-salman', 'Foodies Lounge by Salman', C, 'Gulbahar / Dalazak Road', Z('foodies-lounge-by-salman-peshawar'), [
    I('Pizza (slice)', 'pizza_slice'), I('Zinger burger', 'zinger_burger'), I('Fries', 'fries'), I('Club sandwich', 'club_sandwich'), I('Cake slice', 'cake_slice')], CHECK),
  P('pk2-psh-art-of-baking', 'The Art of Baking', C, 'Gulbahar', Z('bakeries-in-peshawar'), [
    I('Cake slice', 'cake_slice'), I('Cupcake', 'cupcake'), I('Brownie', 'brownie'), I('Pastry', 'pastry')], CHECK),
  P('pk2-psh-ziarat-gul-nan', 'Ziarat Gul Nan Shop', C, 'Gulbahar', Z('bakeries-in-peshawar'), [
    I('Peshawari naan', 'naan', { servings: 1.3 }), I('Roghni naan', 'roghni_naan'), I('Kulcha', 'kulcha')], CHECK),
  P('pk2-psh-qari-soup', 'Qari Soup', C, 'Dalazak Road, around Rafiq Town', Z('restaurants-open-near-me-in-peshawar'), [
    I('Chicken corn soup (bowl)', 'corn_soup'), I('Hot and sour soup', 'hot_sour_soup'), I('Chicken yakhni', 'yakhni')], CHECK),
  P('pk2-psh-zaiqa-bakers', 'Zaiqa Bakers & Sweets', C, 'Dalazak Road', Z('bakeries-in-peshawar'), BAKERY(), CHECK),
  P('pk2-psh-zahir-fish', 'Zahir Fish Centre', C, 'Dalazak Road / Zaryab Colony', Z('fish-restaurants-near-me-peshawar'), FISH(), CHECK),
  P('pk2-psh-musafir-fish-center', 'Musafir Fish Center', C, 'Shero Jangi, Charsadda Road side', Z('fish-restaurants-near-me-peshawar'), FISH(), CHECK),
  P('pk2-psh-khaksar-fish', 'Khaksar Fish Centre', C, 'Warsak Road, Sher Ali Town', Z('fish-restaurants-near-me-peshawar'), FISH(), CHECK),
  P('pk2-psh-afridi-fish', 'Afridi Fish Spot', C, 'Warsak Road, Sher Ali Town', Z('fish-restaurants-near-me-peshawar'), FISH(), CHECK),
  P('pk2-psh-sheen-qamar-fish', 'Sheen Qamar Fish Center, BBQ & Chicken Bar', C, 'Rahatabad', Z('fish-restaurants-near-me-peshawar'), [
    ...FISH().slice(0, 2), I('Chicken tikka (leg)', 'chicken_tikka', S), NAAN], CHECK),
  P('pk2-psh-bagh-fish', 'Bagh Fish Restaurant', C, 'Shakarpura', Z('fish-restaurants-near-me-peshawar'), FISH(), CHECK),
  P('pk2-psh-baba-marhom-jalal-fish', 'Baba Marhom & Jalal Grilled and Fried Fish Center', C, 'Dora Road / Beri Bagh', Z('fish-restaurants-near-me-peshawar'), FISH(), CHECK),
  P('pk2-psh-warsak-food', 'Warsak Food Restaurant', C, 'Warsak Road, around Darmangi', Z('restaurants-open-near-me-in-peshawar'), [
    I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 }), I('Daal mash', 'daal_mash', S), I('Mix sabzi', 'mix_sabzi', S), I('Roti', 'tandoori_roti')], CHECK),
  P('pk2-psh-muzafar-sweets', 'Muzafar Sweets & Bakers', C, 'Warsak Road', Z('bakeries-in-peshawar'), BAKERY(), CHECK),
  P('pk2-psh-nashta-point', 'Nashta Point (Lucky Paye, Channe, Naan & Nehari Centre)', C, 'Gulberg Road', Z('famous-nihari-in-peshawar'), [
    I('Paye (bowl)', 'paye', S), I('Nihari', 'nihari', S), I('Channay', 'cholay', S), I('Naan', 'naan'), I('Chai', 'chai')]),
  P('pk2-psh-haleem-mahal', 'Haleem Mahal Restaurant', C, 'Peshawar', Z('famous-nihari-in-peshawar'), [
    I('Haleem (bowl)', 'haleem', S), I('Chicken nihari', 'nihari', { ...S, servings: 0.9 }), I('Naan', 'naan')], CHECK),

  // ── PESHAWAR: Nasir Bagh Road, Regi Model Town, DHA ──
  P('pk2-psh-melting-spot', 'Melting Spot', C, 'Arbab Tower, Nasir Bagh Road (also Ring Road, Hayatabad)', Z('melting-spot-peshawar'), [
    I('Zinger burger', 'zinger_burger'), I('Cheese burger', 'beef_burger'), I('Loaded fries', 'loaded_fries'), I('Chicken wrap', 'chicken_wrap'), I('Pizza (slice)', 'cheesy_pizza_slice')]),
  P('pk2-psh-paratha-co', 'Paratha & Co.', C, 'Opposite Rabbani Heights, Malakandher', Z('food-delivery-nasir-bagh-road'), [
    I('Paratha', 'paratha', S), I('Anda paratha', 'anda_paratha', S), I('Aloo paratha', 'aloo_paratha', S), I('Paratha roll', 'paratha_roll'), I('Chai', 'chai')], CHECK),
  P('pk2-psh-wreeta', 'Wreeta Restaurant', C, 'Malakandher, Nasir Bagh Road', Z('food-delivery-nasir-bagh-road'), [
    I('Namkeen tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }), I('Mutton karahi (½ kg)', 'mutton_karahi', { ...S, servings: 1.8 }), I('Kabuli pulao', 'kabuli_pulao', S), NAAN], CHECK),
  P('pk2-psh-choco-crisp', 'Choco Crisp Cafe', C, 'Qasr-e-Memaar, Malakandher', Z('food-delivery-nasir-bagh-road'), [
    I('Crêpe (Nutella)', 'crepe'), I('Waffle', 'waffles'), I('Milkshake', 'milkshake'), I('Brownie', 'brownie')], CHECK),
  P('pk2-psh-angaar-shinwari', 'Angaar Shinwari', C, 'Badezo Chowk, Nasir Bagh Road', Z('food-delivery-nasir-bagh-road'), [
    I('Shinwari mutton karahi (½ kg)', 'mutton_karahi', { ...S, servings: 1.8 }), I('Namkeen tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }),
    I('Chicken tikka (leg)', 'chicken_tikka', S), NAAN], CHECK),
  P('pk2-psh-shinwari-dodai', 'Shinwari Dodai Restaurant', C, 'Askari 6, Nasir Bagh Road', Z('food-delivery-nasir-bagh-road'), [
    I('Shinwari mutton karahi (½ kg)', 'mutton_karahi', { ...S, servings: 1.8 }), I('Namkeen tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }),
    I('Kabuli pulao', 'kabuli_pulao', S), NAAN], CHECK),
  P('pk2-psh-doner-usta', 'Doner Usta', C, 'Shinwari Plaza, Nasir Bagh Road', Z('food-delivery-nasir-bagh-road'), [
    I('Doner wrap', 'doner_kebab'), I('Doner wrap (large)', 'doner_kebab', { servings: 1.4 }), I('Fries', 'fries')], CHECK),
  P('pk2-psh-turbo-bites', 'Turbo Bites', C, 'Nasir Bagh (between DHA and Regi Model Town)', Z('food-delivery-dha-peshawar'), [
    I('Zinger burger', 'zinger_burger'), I('Fries', 'fries'), I('Pizza (slice)', 'pizza_slice')], CHECK),
  P('pk2-psh-cake-palace', 'Cake Palace Sweets & Bakers', C, 'Nasir Bagh Road (Canal Town / Askari 6), also University Road', Z('bakeries-in-peshawar'), BAKERY(), CHECK),
  P('pk2-psh-china-bakers', 'China Bakers & Sweets', C, 'Saddiq Akbar Market, D2 Zone 4, Regi Model Town (also Bade Zai Road)', Z('food-delivery-regi-model-town'), BAKERY(), CHECK),
  P('pk2-psh-burger-bliss', 'Burger Bliss Fast Food', C, 'Bismillah Market, Zone 3, Regi Model Town', Z('food-delivery-regi-model-town'), [
    I('Zinger burger', 'zinger_burger'), I('Beef burger', 'beef_burger'), I('Fries', 'fries')], CHECK),
  P('pk2-psh-foodeno', 'FOODENO Cafe & Kitchen', C, 'Bismillah Market, Zone 3, Regi Model Town', Z('food-delivery-regi-model-town'), [
    I('Zinger burger', 'zinger_burger'), I('Club sandwich', 'club_sandwich'), I('Pizza (slice)', 'pizza_slice'), I('Chai', 'chai')], CHECK),
  P('pk2-psh-king-fresh', 'King Fresh Food Restaurant', C, 'Pakistan Chowk, Sector A, DHA Peshawar', Z('food-delivery-dha-peshawar'), [
    I('Zinger burger', 'zinger_burger'), I('Pizza (slice)', 'pizza_slice'), I('Fries', 'fries')], CHECK),
  P('pk2-psh-chai-shai', 'Chai Shai Cafe', C, 'Sector C mini mart, DHA Peshawar', Z('food-delivery-dha-peshawar'), [
    I('Doodh patti chai', 'chai'), I('Karak chai', 'karak_chai'), I('Paratha', 'paratha', S), I('Samosa', 'samosa', S)], CHECK),
  P('pk2-psh-arabian-pizza', 'Arabian Pizza', C, 'Byan Chowk, Hayatabad Road', WL_KP, [
    I('Pizza (slice)', 'cheesy_pizza_slice'), I('Zinger burger', 'zinger_burger'), I('Fries', 'fries')], CHECK),

  // ── PESHAWAR: more directory-listed pizza, dessert and café spots (thinly sourced, all `check`) ──
  P('pk2-psh-pizza-king', 'Pizza King (Hayatabad)', C, 'Hayatabad', Z('restaurants-in-hayatabad-peshawar'), [
    I('Pizza (slice)', 'cheesy_pizza_slice'), I('Wings (6)', 'wings'), I('Fries', 'fries')], CHECK),
  P('pk2-psh-the-crust-pizza', 'The Crust Pizza', C, 'Phase 4 Hayatabad', Z('restaurants-in-hayatabad-peshawar'), [
    I('Pizza (slice)', 'cheesy_pizza_slice'), I('Crown crust pizza (slice)', 'cheesy_pizza_slice', { servings: 1.2 }), I('Fries', 'fries')], CHECK),
  P('pk2-psh-pizza-bar', 'Pizza Bar', C, 'Hayatabad', Z('restaurants-in-hayatabad-peshawar'), [
    I('Pizza (slice)', 'cheesy_pizza_slice'), I('Pizza fries', 'loaded_fries')], CHECK),
  P('pk2-psh-kunafa-ikhwan', 'Kunafa by Ikhwan', C, 'Peshawar (delivery-app listing)', Z('cafes-in-peshawar'), [
    I('Cheese kunafa', 'kunafa', { servings: 1.5 }), I('Dubai chocolate kunafa dessert', 'kunafa', { servings: 1.5 })], CHECK),
  P('pk2-psh-kunafa-sanoo', 'Kunafa by Sanoo', C, 'Peshawar (delivery-app listing)', Z('cafes-in-peshawar'), [
    I('Cheese kunafa', 'kunafa', { servings: 1.5 }), I('Baklava (piece)', 'mithai')], CHECK),
  P('pk2-psh-de-kitchen', 'De Kitchen', C, 'Old Jamrud Road, University Town', Z('restaurants-university-road-university-town-peshawar'), [
    I('Grilled chicken meal', 'grilled_chicken_meal'), I('Zinger burger', 'zinger_burger'), I('Creamy pasta', 'creamy_pasta')], CHECK),
  P('pk2-psh-cafeina-courtyard', 'Cafeina Courtyard', C, 'University Town', Z('restaurants-university-road-university-town-peshawar'), [
    I('Cappuccino', 'cappuccino'), I('Club sandwich', 'club_sandwich'), I('Brownie', 'brownie')], CHECK),
  P('pk2-psh-voila-cafe', 'Voila Cafe', C, 'HBK Arena, Ring Road', Z('cafes-in-peshawar'), [
    I('Iced latte', 'iced_latte'), I('Milkshake', 'milkshake'), I('Grilled sandwich', 'grilled_sandwich')], CHECK),
  P('pk2-psh-aamir-bakery', 'Aamir Bakery & Sweets', C, 'Ring Road / Hayatabad', Z('bakeries-in-peshawar'), BAKERY(), CHECK),
  P('pk2-psh-cake-o-clock', "Cake O'Clock", C, 'Warsak Road', Z('bakeries-in-peshawar'), [
    I('Cake slice', 'cake_slice'), I('Cupcake', 'cupcake'), I('Pastry', 'pastry')], CHECK),
  P('pk2-psh-sugar-plum', 'Sugar Plum', C, 'Ring Road / Hayatabad', Z('bakeries-in-peshawar'), [
    I('Cake slice', 'cake_slice'), I('Cupcake', 'cupcake'), I('Brownie', 'brownie')], CHECK),

  // ── FAISALABAD (optional extra) ──
  P('pk2-fsd-marhaba-mahal', 'Marhaba Mahal', 'Faisalabad', '204 RB, East Canal Road', 'https://menupoint.pk/best-restaurants-in-faisalabad/', [
    I('Seekh kebab', 'seekh_kebab', R), I('Chicken biryani', 'chicken_biryani', R), I('Chicken karahi (half)', 'chicken_karahi', { ...R, servings: 2 }),
    I('Mutton qorma', 'mutton_qorma', R), I('Naan', 'naan')]),
  P('pk2-fsd-masala-house', 'Masala House', 'Faisalabad', 'Boulevard Mall, East Canal Road', 'https://www.pakistantruth.com/restaurants-in-faisalabad/', [
    I('Chicken karahi (half)', 'chicken_karahi', { ...R, servings: 2 }), I('Chicken handi', 'chicken_handi', R), I('Daal makhani', 'daal_makhani', R), I('Naan', 'naan')], CHECK),
  P('pk2-fsd-latte-e-te', 'Latte e tè', 'Faisalabad', 'Mall 2, Kohinoor City', 'https://www.pakistantruth.com/restaurants-in-faisalabad/', [
    I('Latte', 'latte'), I('Cappuccino', 'cappuccino'), I('Cheesecake', 'cheesecake'), I('Club sandwich', 'club_sandwich')]),
  P('pk2-fsd-tandoori', 'Tandoori Restaurant', 'Faisalabad', 'Faisalabad', 'https://www.pakistantruth.com/restaurants-in-faisalabad/', [
    I('Chicken tikka (leg)', 'chicken_tikka', R), I('Seekh kebab', 'seekh_kebab', R), I('Mutton karahi (half)', 'mutton_karahi', { ...R, servings: 2 }), I('Tandoori roti', 'tandoori_roti')], CHECK),
  P('pk2-fsd-melting-swan', 'The Melting Swan', 'Faisalabad', 'The Boulevard Mall, Canal Expressway', 'https://www.pakistantruth.com/restaurants-in-faisalabad/', [
    I('Moroccan steak', 'steak'), I('Korean wings (6)', 'wings'), I('Creamy pasta', 'creamy_pasta'), I('Loaded fries', 'loaded_fries')]),
  P('pk2-fsd-rawayat', 'Rawayat', 'Faisalabad', '9 D Commercial Area', 'https://www.pakistantruth.com/restaurants-in-faisalabad/', [
    I('Chicken karahi (half)', 'chicken_karahi', { ...R, servings: 2 }), I('Mutton handi', 'mutton_qorma', R), I('BBQ platter (per person)', 'mixed_grill', { servings: 0.6 }), I('Naan', 'naan')], CHECK),
  P('pk2-fsd-main-street-cafe', 'Main Street Cafe', 'Faisalabad', 'Owais Road', 'https://www.pakistantruth.com/restaurants-in-faisalabad/', [
    I('Beef burger', 'beef_burger'), I('Steak', 'steak'), I('Creamy pasta', 'creamy_pasta'), I('Fries', 'fries')], CHECK),
  P('pk2-fsd-silver-spoon', 'Silver Spoon Restaurant', 'Faisalabad', 'Near Jamia Masjid, 116-P Kohinoor City', 'https://menupoint.pk/best-restaurants-in-faisalabad/', [
    I('Chicken karahi (half)', 'chicken_karahi', { ...R, servings: 2 }), I('Grilled chicken meal', 'grilled_chicken_meal'), I('Chicken chow mein', 'chow_mein'), I('Naan', 'naan')], CHECK),
  P('pk2-fsd-fine-dine', 'Fine Dine', 'Faisalabad', 'Susan Road, opposite Faizan-e-Madina', 'https://www.pakistantruth.com/restaurants-in-faisalabad/', [
    I('Chicken karahi (half)', 'chicken_karahi', { ...R, servings: 2 }), I('Steak', 'steak'), I('Chicken biryani', 'chicken_biryani', R)], CHECK),
  P('pk2-fsd-kababish-dera', 'Kababish Dera', 'Faisalabad', 'Block Z, Madina Town', 'https://www.pakistantruth.com/restaurants-in-faisalabad/', [
    I('Seekh kebab', 'seekh_kebab', S), I('Chicken tikka (leg)', 'chicken_tikka', S), I('Mutton karahi (half)', 'mutton_karahi', { ...S, servings: 2 }), I('Naan', 'naan')]),
  P('pk2-fsd-sariyas', "Sariya's Sip N Bites", 'Faisalabad', 'Centre Point, Kohinoor City', 'https://menupoint.pk/best-restaurants-in-faisalabad/', [
    I('Chai', 'chai'), I('Coffee (latte)', 'latte'), I('Zinger burger', 'zinger_burger'), I('Samosa', 'samosa')]),
  P('pk2-fsd-portobello', 'Portobello', 'Faisalabad', 'Do Burj Plaza, Kohinoor City', 'https://menupoint.pk/best-restaurants-in-faisalabad/', [
    I('Pizza (slice)', 'pizza_slice'), I('Creamy pasta', 'creamy_pasta'), I('Lasagna', 'lasagna'), I('Garlic bread', 'garlic_bread')]),
  P('pk2-fsd-cock-n-bull', "Cock 'N' Bull", 'Faisalabad', "D Ground, People's Colony No 1", 'https://menupoint.pk/best-restaurants-in-faisalabad/', [
    I('Sizzling steak', 'steak'), I('Spicy wings (6)', 'wings'), I('Beef burger', 'beef_burger'), I('Fries', 'fries')]),
  P('pk2-fsd-baba-tikkah', 'Baba Tikkah', 'Faisalabad', 'Hakeem Sultan Ahmad Dawoodi Road, D Ground', 'https://menupoint.pk/best-restaurants-in-faisalabad/', [
    I('Chicken tikka (leg)', 'chicken_tikka', S), I('Seekh kebab', 'seekh_kebab', S), I('Malai boti (seekh)', 'chicken_boti', S), I('Naan', 'naan')]),
  P('pk2-fsd-buddys-kitchen', "Buddy's Kitchen", 'Faisalabad', 'Unique Plaza, Commercial Area, Kohinoor City', 'https://menupoint.pk/best-restaurants-in-faisalabad/', [
    I('Chicken karahi (half)', 'chicken_karahi', { ...R, servings: 2 }), I('Creamy pasta', 'creamy_pasta'), I('Beef burger', 'beef_burger')], CHECK),
  P('pk2-fsd-nawab', 'Nawab Restaurant', 'Faisalabad', '360-A Millat Chowk', 'https://menupoint.pk/best-restaurants-in-faisalabad/', [
    I('Chicken karahi (half)', 'chicken_karahi', { ...R, servings: 2 }), I('Chicken tikka (leg)', 'chicken_tikka', R), I('Naan', 'naan')], CHECK),
  P('pk2-fsd-canteen-hazara', 'The Canteen (Hazara Hotel)', 'Faisalabad', 'M.A. Jinnah Road', 'https://menupoint.pk/best-restaurants-in-faisalabad/', [
    I('Chicken tikka (leg)', 'chicken_tikka', S), I('Mutton karahi (half)', 'mutton_karahi', { ...S, servings: 2 }), I('Chicken handi', 'chicken_handi', S), I('Naan', 'naan')]),
];
