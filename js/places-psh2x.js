// Peshawar cafés, dessert spots and upscale sit-down restaurants (round 3), researched Dec 2026 from Mulk's Peshawar café
// guide (updated Aug 2026), Zarrasha's Peshawar restaurant and menu pages (items taken from the restaurants' public
// listings, checked Oct 2026), foodpanda listing snippets (menu item names only, as quoted in search results), Wanderlog
// place pages (the Google reviews they quote) and the Usmania party/lunch-box menu card scanned by BlogPakistan (2022).
// Menu items are dishes these sources actually name. None of these places publishes nutrition figures, so every item is a
// QK estimate from the closest dish model. Places marked `check` were weakly sourced (area not confirmed, an older menu
// card, a delivery listing with no address, or a review saying the outlet had moved).
// Peshawar's café scene is thin online: most cafés/upscale places found were already in places-psh.js (Café Crunch,
// Jan's Deli, Bread Chef, Downtown Bistro, Gelato House Black Café, Ghwakhe, LOKANTA, Asian Wok, Monal, Silver Dragon,
// Hong Kong) or are national chains (Gloria Jean's, Tim Hortons, Coffee Bean, Layers, Cinnabon).
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const Z = (slug) => `https://www.zarrasha.com/${slug}/`;
const FP = (slug) => `https://www.foodpanda.pk/restaurant/${slug}`;
const MULK = 'https://mulk.pk/guides/best-cafes-peshawar';
const C = 'Peshawar';
const CHECK = { check: true };

export const PSH2X_PLACES = [
  // ---------------- Cafés, brunch and coffee ----------------
  P('cafe-ottimo-psh2', 'Cafe Ottimo', C, 'Deans Heights, Phase 2 Hayatabad', FP('vije/cafe-ottimo-vije'), [
    I('Desi thali (breakfast)', 'halwa_puri', { ...R, servings: 1.1 }), I('Pakistani omelette', 'omelette', R),
    I('Lahori chanay', 'cholay', R), I('Shakshuka', 'shakshuka', R), I('Skillet qeema', 'qeema', R),
    I('Croissant chicken sandwich', 'croissant', { ...R, servings: 1.8 }),
    I('Jenga French toast', 'french_toast', { ...R, servings: 1.3 }),
    I('Spicy Moroccan steak', 'steak', R), I('Jalapeño cheese steak', 'steak', { ...R, servings: 1.1 }),
    I('Chicken stripes with fries', 'nuggets', { ...R, servings: 1.5 }),
    I('Classic fish & chips', 'fish_and_chips', R), I('Baked pasta', 'lasagna', R), I('Chicken chow mein', 'chow_mein', R),
    I('Three milk cake (slice)', 'cake_slice', R), I('Chocolate fudge cake (slice)', 'cake_slice', { ...R, servings: 1.1 })]),
  P('voila-cafe-psh2', 'Voila Cafe', C, 'HBK Arena, Achini Payan (Ring Road)', FP('zh9n/voila-cafe-hbk-arena'), [
    I('Chicken fettuccine pasta', 'creamy_pasta', R), I('Spicy chicken parmesan pasta', 'chicken_parmesan', R),
    I('Spicy Voila pasta', 'creamy_pasta', R), I('Hot & spicy peri peri chicken', 'peri_peri_chicken', R),
    I('Meat trilogy platter', 'mixed_grill', R), I('BBQ wings', 'wings', R), I('Chicken nachos', 'nachos', R),
    I('Crispy crunch wrap', 'chicken_wrap', R), I('Chicken creamy wild mushroom soup', 'cream_soup', R),
    I('Traditional hot & sour soup', 'hot_sour_soup', R), I('Beef steak', 'steak', R)]),
  P('the-nook-cafe-psh2', 'The Nook Cafe', C, 'Lower ground floor, Uhad Tower, Phase 3 Chowk, Jamrud Road', MULK, [
    I('Mushroom beef steak', 'steak', R), I('Prawns', 'grilled_fish', { ...R, servings: 0.8 }),
    I('Chicken parmesan', 'chicken_parmesan', R), I('Sizzling brownie (with ice cream)', 'brownie', { ...R, servings: 2 }),
    I('Caramel bread pudding', 'cake_slice', { ...R, servings: 1.3 })], CHECK),
  P('peshawar-tea-house-psh2', 'Peshawar Tea House', C, 'Main Tehkal Payan (next to Afridi Medical Complex)', FP('y2ln/peshawar-tea-house-tehkal'), [
    I('Gur wali chai', 'chai', R), I('Malai wali chai', 'chai', { ...R, servings: 1.3 }),
    I('Chocolate chai', 'hot_chocolate', { ...R, servings: 0.8 }), I('Coffee chai', 'chai', { ...R, servings: 1.2 }),
    I('Omelette paratha', 'anda_paratha', R), I('Chicken cheese paratha', 'paratha', { ...R, servings: 1.6 }),
    I('Chocolate paratha', 'paratha', { ...R, servings: 1.4 })], CHECK), // menu items from the pt2j listing; branch link not certain

  // ---------------- Bakeries, desserts and drinks ----------------
  P('burning-brownie-psh2', 'Burning Brownie', C, 'Sher Khan Road, Bashirabad (Cantt)', FP('gmqe/burning-brownie-peshawar'), [
    I('Plain brownie', 'brownie'), I('Double choco chip cookie', 'chocolate_chip_cookie'),
    I('Cheesecake slice', 'cheesecake'), I('Nutella pastry', 'pastry', { servings: 1.1 }),
    I('Raspberry confusion pastry', 'pastry'), I('Chocolate Snicker pastry', 'pastry', { servings: 1.2 }),
    I('Cream puff', 'cream_roll', { servings: 1.2 }), I('Milk cake (slice)', 'cake_slice'),
    I('Iced Spanish latte', 'spanish_latte'), I('Grilled chicken sandwich', 'grilled_sandwich'),
    I('Cheese melt 2.0 (sandwich)', 'grilled_sandwich', { servings: 1.2 })]),
  P('jans-bakers-saddar-psh2', "Jan's Bakers (Saddar)", C, '6 Saddar Road / Sunehri Masjid Road, Peshawar Cantt', Z('jans-bakery-peshawar-saddar'), [
    I('Pink pastry', 'pastry'), I('Cream roll', 'cream_roll'), I('Cream puff', 'cream_roll', { servings: 1.2 }),
    I('Pistachio butter biscuits (4)', 'nankhatai', { servings: 2 }), I('Swiss roll (slice)', 'cake_slice', { servings: 0.7 }),
    I('Sohan halwa (piece)', 'sohan_halwa'), I('Barfi (piece)', 'mithai')], CHECK),
  P('brookie-hbk-psh2', 'Brookie', C, 'HBK, Main Ring Road, Achini Payan', FP('u36f/brookie-hbk-u36f'), [
    I('Classic chocolate chip cookie', 'chocolate_chip_cookie', { servings: 1.4 }),
    I('Triple chocolate cookie', 'chocolate_chip_cookie', { servings: 1.5 }), I('Nutella cookie', 'chocolate_chip_cookie', { servings: 1.5 }),
    I('Lotus cookie', 'chocolate_chip_cookie', { servings: 1.5 }), I('Red velvet cookie', 'chocolate_chip_cookie', { servings: 1.4 }),
    I('Kunafa cookie', 'chocolate_chip_cookie', { servings: 1.6 }), I('Walnut chocolate chip cookie', 'chocolate_chip_cookie', { servings: 1.4 })], CHECK),
  P('churn-station-psh2', 'Churn Station', C, 'Peshawar (delivery listing; area not confirmed)', FP('qzqz/churn-station-peshawar-qzqz'), [
    I('Cookie Junction sundae', 'sundae', { servings: 1.1 }), I('Chocolate vanilla sundae', 'sundae'),
    I('Belgian chocolate shake', 'milkshake', { servings: 1.1 }), I('Strawberry Madness shake', 'milkshake'),
    I('Cookies & cream shake', 'milkshake', { servings: 1.1 }), I('Special Churn ice cream (2 scoops)', 'ice_cream')], CHECK),
  P('wedrink-hbk-psh2', 'WeDrink', C, 'HBK Arena, Achini Payan (Ring Road)', FP('e996/wedrink-hbk-arena-peshawar'), [
    I('Brown sugar pearl milk tea', 'bubble_tea', { servings: 1.1 }), I('Original milk tea', 'bubble_tea', { servings: 0.85 }),
    I('Passion fruit pearl & jelly tea', 'iced_tea', { servings: 1.4 }), I('Blueberry seed tea', 'iced_tea'),
    I('Lemon black tea', 'iced_tea', { servings: 0.8 }), I('Mango smoothie with coconut jelly', 'smoothie', { servings: 1.1 }),
    I('Boba milkshake', 'milkshake'), I('Brown sugar pearl sundae', 'sundae'), I('Chocolate Oreo sundae', 'sundae', { servings: 1.1 })]),

  // ---------------- Upscale and famous sit-down restaurants ----------------
  P('basha-istanbul-psh2', 'Basha Istanbul', C, 'Main University Road, Tehkal (near Hamayun Tower and Bait Al Arab Mandi)', Z('basha-istanbul-peshawar'), [
    I('Adana kebab (2 skewers)', 'koobideh_kebab', { ...R, servings: 2 }), I('Testi kebab (clay-pot meat)', 'mutton_qorma', { ...R, servings: 1.2 }),
    I('Inegol kofte', 'seekh_kebab', { ...R, servings: 2 }), I('Lamb shish tikka', 'lamb_tikka', R),
    I('Chicken shawaya', 'shish_tawook', R), I('Lamb chops', 'mutton_chops', R),
    I('BBQ platter (per person)', 'mixed_grill', { ...R, servings: 1.2 }), I('Hummus with lamb', 'hummus', { ...R, servings: 1.4 }),
    I('Mutabbal', 'mutabbal', R), I('Fattoush', 'fattoush', R), I('Falafel', 'falafel', R),
    I('Chicken pide', 'pide', R), I('Chicken kabsa', 'chicken_kabsa', R), I('Cheese kunafa', 'kunafa', R)]),
  P('salt-and-lamb-psh2', 'Salt & Lamb', C, 'Sher Khan Road, Bashirabad (Food Court area), Peshawar Cantt', Z('salt-and-lamb-peshawar-menu'), [
    I('Kabuli pulao', 'kabuli_pulao', R), I('Chicken white handi', 'chicken_handi', R),
    I('Chicken malai boti', 'malai_boti', R), I('Reshmi kabab', 'reshmi_kebab', R), I('Afghani beef tikka', 'lamb_tikka', R),
    I('Peppercorn steak', 'steak', R), I('Mushroom steak', 'steak', R), I('Moroccan steak', 'steak', R),
    I('Fish Normande', 'grilled_fish', { ...R, servings: 1.2 }), I('Fried fish & chips', 'fish_and_chips', R),
    I('Beef chilli dry', 'chilli_chicken', R), I('Spicy creamy pasta', 'creamy_pasta', R),
    I('Chicken parmesan', 'chicken_parmesan', R), I('Roghni naan', 'roghni_naan', R)]),
  P('almaidah-hayatabad-psh2', 'Almaidah', C, 'Zangal (Akhunzada) Market, Street 1, Phase 6 Hayatabad', Z('almaidah-restaurant-hayatabad-menu'), [
    I('Chicken malai boti', 'malai_boti', R), I('Chicken leg piece (BBQ)', 'chicken_tikka', R),
    I('Reshmi kabab', 'reshmi_kebab', R), I('Chicken karahi (per person)', 'chicken_karahi', R),
    I('Seekh kabab karahi', 'chicken_karahi', { ...R, servings: 1.1 }), I('Special chicken boneless handi', 'chicken_handi', R),
    I('Special Kabuli pulao', 'kabuli_pulao', R), I('Almaidah special biryani', 'chicken_biryani', R),
    I('Hot & sour soup', 'hot_sour_soup', R), I('Chicken chow mein', 'chow_mein', R),
    I('Chicken Manchurian with rice', 'manchurian', R), I('Finger fish', 'fried_fish', R), I('Daal mash', 'daal_mash', R),
    I('Roghni naan', 'roghni_naan', R)]),
  P('usmania-restaurant-psh2', 'Usmania Restaurant', C, 'University Road / GT Road, Tehkal (restaurant and shadi hall)', 'https://blogpakistan.pk/wp-content/uploads/2022/10/Usmania-Restaurant-Peshawar-Menu.pdf', [
    I('Usmania special beef fried', 'beef_fry', S), I('Finger fish', 'fried_fish', S), I('Chicken qorma', 'chicken_qorma', S),
    I('Reshmi kabab', 'reshmi_kebab', S), I('Beef palak', 'palak_gosht', S), I('Kabuli pulao', 'kabuli_pulao', S),
    I('Dhaka chicken', 'chilli_chicken', S), I('Chicken roast (quarter)', 'chargha', { ...S, servings: 0.5 }),
    I('Chicken jalfrezi', 'chicken_jalfrezi', S), I('Mutton biryani', 'mutton_biryani', S),
    I('Kheer', 'kheer'), I('Peshawari qehwa', 'kehwa')], CHECK), // 2022 menu card; one 2025 review says it had moved
  P('sheen-tikka-psh2', 'Sheen Tikka Restaurant', C, 'Ring Road, opposite Hayatabad toll plaza', Z('sheen-tikka-restaurant-peshawar-hayatabad'), [
    I('Chicken tikka (leg/breast piece)', 'chicken_tikka', S), I('Mutton karahi (per person)', 'mutton_karahi', { ...S, servings: 1.5 }),
    I('Balochi chicken sajji (half)', 'sajji', S), I('Dumpukht (per person)', 'dampukht', S),
    I('Fried fish (quarter kg)', 'fried_fish', { ...S, servings: 1.4 })], CHECK),
];
