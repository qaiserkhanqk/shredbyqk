// Peshawar restaurants, cafés, dessert shops and local food spots (round 3), researched 3 Dec 2026 from foodpanda.pk
// Peshawar listing and restaurant pages (address and menu item names as listed), Wanderlog's Khyber Pakhtunkhwa list
// and place pages (Google open/closed status; places shown closed were left out), Zarrasha's Peshawar food guides,
// The Friday Times (Namak Mandi feature, 2017), Dawn (Naan Sense, 2016) and BlogPakistan (Peshawar street food). Menu
// items are the dishes those sources actually name, filled out with the place's obvious core menu where sources name few.
// Each item is a QK estimate from the closest dish model unless it has `official` values (none here: no Peshawar
// restaurant publishes nutrition). Places marked `check` were weakly sourced (a name in an old article or blog list,
// no exact address, a foodpanda listing with only a few items, or a Wanderlog page with no reviews quoted) or possibly closed.
// Portions follow places-psh.js: a Peshawari chapli kabab ≈ servings 1.3; Peshawari naan ≈ 1.3; "½ kg karahi" ≈ 1.8
// katoris; a biryani/pulao plate from a biryani centre ≈ 1.2 plates; pizzas are counted in slices; Afghani burger ≈ 1.2.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const Z = (slug) => `https://www.zarrasha.com/${slug}/`;
const F = (path) => `https://www.foodpanda.pk/restaurant/${path}`;
const C = 'Peshawar';
const CHECK = { check: true };
const FT_NAMAK = 'https://thefridaytimes.com/02-Jun-2017/from-kabul-badayun-and-beyond';
const BP_STREET = 'https://blogpakistan.pk/street-food-peshawar';
const WL_KP = (id) => `https://wanderlog.com/list/geoCategory/${id}`;

export const PSH2_PLACES = [
  // ---------- Old city: Namak Mandi, Qissa Khwani, Board Bazaar, Hashtnagri ----------
  P('psh2-shinwari-tikka-house-namak-mandi', 'Shinwari Tikka House (Raees Khan)', C, 'Namak Mandi (also a shop on University Road)', FT_NAMAK, [
    I('Mutton karahi (½ kg, per person of 2)', 'mutton_karahi', { ...S, servings: 0.9 }), I('Namkeen mutton tikka (per seekh)', 'lamb_tikka', S),
    I('Lamb chops (namkeen boti)', 'mutton_chops', S), I('Naan', 'naan', { servings: 1.3 })], CHECK),
  P('psh2-tahir-cafe-namak-mandi', 'Tahir Cafe', C, 'Main Namak Mandi Chowk, opposite Dita Sweets', F('zx91/tahir-cafe-namak-mandi-zx91'), [
    I('Chicken shawarma', 'shawarma', R), I('Zinger paratha roll', 'paratha_roll', { ...R, servings: 1.2 }), I('Chicken paratha roll', 'paratha_roll', R),
    I('Malai boti pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Chicken tikka', 'chicken_tikka', R)]),
  P('psh2-shan-food-juice-qissa-khwani', 'Shan Food & Juice Corner', C, 'Qissa Khwani Bazaar, near Kabuli Gate', F('z6nx/shan-food-and-juice-corner'), [
    I('Silver fish (fried)', 'fried_fish', S), I('Chawal (plate)', 'plain_rice', R), I('Falooda', 'falooda'), I('Kheer', 'kheer'),
    I('Mango shake', 'milkshake'), I('Fruit cream', 'fruit_chaat', { servings: 1.2 })]),
  P('psh2-afghani-fast-food-house-board-bazaar', 'Afghani Fast Food House', C, 'Board Bazaar, Jamrud Road', FT_NAMAK, [
    I('Afghani burger', 'afghani_burger', { ...S, servings: 1.2 }), I('Mantu (Afghan dumplings, plate)', 'dumplings', R),
    I('Fries', 'fries', S)], CHECK),
  P('psh2-kabul-fast-food-board-bazaar', 'Kabul Fast Food & Restaurant', C, 'Board Bazaar, Malik Plaza', F('o985/kabul-fast-food-and-restaurant'), [
    I('Uzbaki pulao (plate)', 'kabuli_pulao', { ...S, servings: 1.2 }), I('Afghani seekh tikka', 'seekh_kebab', S),
    I('Chicken sajji (quarter)', 'chargha', { ...S, servings: 0.5 }), I('Afghani special mantu (plate)', 'dumplings', R),
    I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.5 }), I('Afghani burger', 'afghani_burger', { ...S, servings: 1.2 })]),
  P('psh2-taroon-juice-fast-food', 'Taroon Juice & Fast Food', C, 'Board Bazaar, Jamrud Road (opposite Taroon Hall)', F('a07k/taroon-juice-and-fast-food-main-branch'), [
    I('Afghani sada burger', 'afghani_burger', { ...S, servings: 1.2 }), I('Afghani sausages burger', 'afghani_burger', { ...S, servings: 1.3 }),
    I('Hot wings (6)', 'wings', S), I('Bihari roll', 'paratha_roll', R), I('Alfredo pasta', 'creamy_pasta', R), I('Fresh juice', 'fresh_juice')]),
  P('psh2-dawar-rajar-motay-chawal', 'Dawar Charsadda Rajar Motay Chawal', C, 'Hashtnagri, opposite Hashtnagri police station', F('n1ho/dawar-charsadda-rajar-motay-chawal-hashtnagri'), [
    I('Charsadda motay chawal with meat (plate)', 'beef_pulao', { ...S, servings: 1.2 }), I('Motay chawal (half plate)', 'beef_pulao', { ...S, servings: 0.7 }),
    I('Motay chawal (double plate)', 'beef_pulao', { ...S, servings: 2 })], CHECK),
  P('psh2-abaseen-biryani-pajagi-road', 'Abaseen Biryani Centre', C, 'Bacha Khan Chowk, near Shama Cinema, Pajagi Road', F('slkz/abaseen-biryani-centre-slkz'), [
    I('Chicken biryani (plate)', 'chicken_biryani', { ...S, servings: 1.2 }), I('Sada biryani (plate)', 'chicken_biryani', { ...S, servings: 1.1 }),
    I('Raita', 'raita')], CHECK),
  P('psh2-kaltoor-food-house-nothia', 'Kaltoor Food House (KFH)', C, 'Nothia Jadeed Road, near Mushtaqabad Chowk', F('aph4/kaltoor-food-house-kfh-aph4'), [
    I('Fried fish (malai / rahu / silver / surmai, ½ kg)', 'fried_fish', { ...S, servings: 2.7 }), I('Full chicken deep-fry (per person of 4)', 'broast', S),
    I('Naan', 'naan', { servings: 1.3 })], CHECK),
  P('psh2-pak-ghazi-biryani', 'Pak Ghazi Biryani Centre', C, 'Sunehri Masjid Road opposite Nothia stop (Saddar); also Stadium Chowk, Kala Bari and Hayatabad', F('gx62/pak-ghazi-biryani-centre-saddar'), [
    I('Sada biryani (plate)', 'chicken_biryani', { ...S, servings: 1.1 }), I('Chicken biryani (plate)', 'chicken_biryani', { ...S, servings: 1.2 }),
    I('Special chicken biryani (plate)', 'chicken_biryani', { ...S, servings: 1.4 }), I('Chicken biryani (1 kg, per person of 3)', 'chicken_biryani', { ...S, servings: 1.3 }),
    I('Raita', 'raita')]),

  // ---------- Saddar, Cantt, Shami Road, Army Stadium ----------
  P('psh2-new-iqbal-burgers-saddar', 'New Iqbal Burgers', C, 'Saddar Road, Peshawar Cantt', W(2907573), [
    I('Chicken burger', 'chicken_burger', S), I('Anda shami burger', 'anda_shami_burger', S), I('Zinger burger', 'zinger_burger', S),
    I('Fries', 'fries', S)]),
  P('psh2-bata-foods-fawara-chowk', 'Bata Foods', C, 'Fawara Chowk, Saddar (next to Bata Kulfi)', F('dvas/bata-foods'), [
    I('Afghani special grilled shawarma', 'shawarma', { ...R, servings: 1.2 }), I('Special chicken shawarma', 'shawarma', R),
    I('Zinger burger', 'zinger_burger', R), I('Chicken cheese burger', 'chicken_burger', R), I('Milk boba tea', 'bubble_tea')]),
  P('psh2-burger-mayo-pizza-parlour', 'Burger Mayo & Pizza Parlour', C, 'Shahzeb Plaza, Gulberg 2 main road, Peshawar Cantt', W(3205242), [
    I('Crown crust pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }), I('Chicken paratha roll', 'paratha_roll', R),
    I('Zinger burger', 'zinger_burger', R), I('Fries', 'fries', R)]),
  P('psh2-artisans-plate-army-food-court', "Artisan's Plate", C, 'Army Food Court, Shami Road (next to Salt & Lamb)', F('vuzc/artisans-plate'), [
    I('Chicken corn soup', 'corn_soup', R), I('Chicken strips (6)', 'nuggets', { ...R, servings: 1.5 }), I('Beef nachos', 'nachos', R),
    I('Plain pulao with biryani (plate)', 'chicken_biryani', R), I('Onion rings basket', 'onion_rings', R), I('Grilled steak', 'steak', R)]),
  P('psh2-santorini-steak-house', 'Santorini Steak House (by Bread Chef)', C, 'Sher Khan Road near Garrison Park; Deans Heights, Hayatabad Phase 2', F('plht/santorini-steak-house-by-bread-chef-garrison-plht'), [
    I('Beef steak with sides', 'steak', R), I('Grilled chicken steak', 'grilled_chicken_meal', R), I('Club sandwich', 'club_sandwich', R),
    I('Zinger burger', 'zinger_burger', R), I('Pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 })]),
  P('psh2-the-brix-army-stadium', 'The Brix', C, 'Inside Army Stadium, Shami Road', F('yfuh/the-brix'), [
    I('Buffalo wings (6)', 'wings', R), I('Brix loaded fries', 'loaded_fries', R), I('Zinger wrap', 'chicken_wrap', R),
    I('Chicken shawarma', 'shawarma', R), I('Grill burger', 'chicken_burger', R), I('Chicken broast (2 pcs)', 'broast', R)]),
  P('psh2-aya-kitchen-army-stadium', 'Aya Kitchen', C, 'Army Stadium', F('y3ss/aya-kitchen-army-stadium-y3ss'), [
    I('Chicken gyro on pita', 'shawarma', R), I('Falafel on pita', 'falafel_sandwich', R), I('Kofta kabab on pita', 'doner_kebab', R),
    I('Chicken tikka pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Loaded fries', 'loaded_fries', R)]),
  P('psh2-puffs-army-stadium', 'Puffs', C, 'Mil Mastya Food Court, Army Stadium', F('c6c8/puffs-c6c8'), [
    I('Lotus puffs (box)', 'pancakes', { servings: 1.2 }), I('Belgian waffle (Nutella / Oreo / Lotus)', 'waffles'),
    I('Pistachio kunafa crepe', 'crepe'), I('Hazelnut crepe', 'crepe')]),
  P('psh2-shawarma-lab-cantt', 'Shawarma Lab', C, 'Sher Khan Road, opposite old Army Stadium gate, Peshawar Cantt', F('yptm/shawarma-lab'), [
    I('Simple shawarma', 'shawarma', R), I('Cheese shawarma', 'shawarma', { ...R, servings: 1.2 }), I('Zinger shawarma', 'shawarma', { ...R, servings: 1.3 }),
    I('Chicken burrito', 'burrito', R), I('BBQ wings (6)', 'wings', R), I('Chicken loaded fries', 'loaded_fries', R)]),
  P('psh2-wedrink-peshawar', 'WeDrink', C, 'Opposite Garrison Arena, Shami Road; HBK Arena, Ring Road', F('qnwa/wedrink'), [
    I('Brown sugar pearl milk tea', 'bubble_tea', { servings: 1.2 }), I('Original milk tea', 'bubble_tea'), I('Peach fruit tea', 'iced_tea'),
    I('Matcha ice cream cup', 'ice_cream')]),
  P('psh2-mohmand-juice-point-civil-quarters', 'Mohmand Juice Point', C, 'Civil Quarters', F('vw6x/mohmand-juice-point'), [
    I('Kabuli special pulao (plate)', 'kabuli_pulao', { ...S, servings: 1.2 }), I('Balochi special sajji (quarter)', 'chargha', { ...S, servings: 0.5 }),
    I('Chicken karahi (half, per person of 2)', 'chicken_karahi', { ...S, servings: 1.5 }), I('Special rosh (per person)', 'mutton_rosh', S),
    I('Grilled fish', 'grilled_fish', R), I('Daal mash', 'daal_mash', S)]),

  // ---------- University Road, Tehkal, University Town, Board ----------
  P('psh2-innayat-fruit-chaat', 'Innayat Fruit Chaat Point', C, 'University Road near NBP, Tehkal', W(10970562), [
    I('Fruit chaat (plate)', 'fruit_chaat', { servings: 1.3 }), I('Fruit chaat (small)', 'fruit_chaat'), I('Fresh juice', 'fresh_juice')]),
  P('psh2-tosha-khana-tehkal', 'Tosha Khana Restaurant', C, 'Tehkal stop, next to Chitral Haleem Point', F('v5j2/tosha-khana-restaurant-tehkal'), [
    I('Sada Kabuli pulao (plate)', 'kabuli_pulao', S), I('Haleem (katori)', 'haleem', S), I('Lahori murgh cholay', 'cholay', S),
    I('Chicken nihari', 'nihari', S), I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.5 }), I('Gur chai', 'chai')]),
  P('psh2-pukhtoon-fast-food-tehkal', 'Pukhtoon Fast Food', C, 'Tehkal, next to NADRA office', F('el63/pukhtoon-fast-food'), [
    I('Zinger burger', 'zinger_burger', S), I('Shami anda burger', 'anda_shami_burger', S), I('Chicken shawarma', 'shawarma', S),
    I('Chicken tikka paratha roll', 'paratha_roll', S), I('Chicken chow mein', 'chow_mein', R)]),
  P('psh2-prince-star-fast-food-tehkal', 'Prince Star Fast Food', C, 'Tehkal, next to Downtown', F('ht47/prince-star-fast-food-ht47'), [
    I('Zinger burger', 'zinger_burger', S), I('Chicken tikka burger', 'chicken_burger', S), I('Chicken shawarma', 'shawarma', S),
    I('Chicken chow mein', 'chow_mein', R), I('Wings (4)', 'wings', S)]),
  P('psh2-afghani-watandar-burger', 'Afghani Watandar Burger & Fast Food', C, 'University Road', F('us1h/afghani-watandar-burger-and-fast-food-us1h'), [
    I('Afghani sada burger (medium)', 'afghani_burger', S), I('Afghani beef sausage burger', 'afghani_burger', { ...S, servings: 1.2 }),
    I('Chicken biryani (plate)', 'chicken_biryani', S), I('Afghani seekh kabab', 'seekh_kebab', S), I('Namkeen lassi', 'salted_lassi')]),
  P('psh2-mfz-university-road', 'MFZ', C, 'University Road opposite Custom House (Town); also Zaryab Colony and Faqirabad', F('x9b6/mfz'), [
    I('Classic corn dog', 'hot_dog', R), I('Potato corn dog', 'hot_dog', { ...R, servings: 1.2 }), I('Nashville chicken tender', 'nuggets', { ...R, servings: 1.5 }),
    I('Big Monster burger', 'beef_burger', { ...R, servings: 1.3 }), I('Shakshuka', 'shakshuka', R)]),
  P('psh2-soft-swirl', 'Soft Swirl', C, 'University Road opposite Custom House; also Gulbahar and Barisco', F('m5wi/soft-swirl-university-road'), [
    I('Soft-serve cone', 'ice_cream'), I('Sundae', 'sundae'), I('Shake', 'milkshake'), I('Chicken burger', 'chicken_burger', R)]),
  P('psh2-churn-station', 'Churn Station', C, 'Zahid Plaza, Tehkal Payan, University Road', F('qzqz/churn-station-peshawar-qzqz'), [
    I('Brownie fudge sundae', 'sundae', { servings: 1.3 }), I('Chocolate vanilla sundae', 'sundae'), I('Cookie Monster shake', 'milkshake', { servings: 1.2 }),
    I('Mango shake', 'milkshake'), I('Ice cream (2 scoops)', 'ice_cream')]),
  P('psh2-sweet-creme-tehkal', 'Sweet Creme', C, 'GT Road, Tehkal (University Town); also Deans Heights, Hayatabad Phase 2', F('qhe7/sweet-creme-university-town'), [
    I('Molten lava cake with vanilla', 'lava_cake'), I('Lotus waffle', 'waffles'), I('Waffle with ice cream', 'waffles', { servings: 1.4 }),
    I('Super cup (sundae)', 'sundae'), I('Shake', 'milkshake')]),
  P('psh2-cold-flame', 'Cold Flame', C, 'Avon Super Store, Spogmay Plaza, University Road', F('t9ri/cold-flame'), [
    I('Ice cream (2 scoops)', 'ice_cream'), I('Kulfa ice cream (2 scoops)', 'ice_cream'), I('Chicken shawarma', 'shawarma', R),
    I('Chicken chat pata (popcorn chicken)', 'nuggets', R), I('Zinger burger', 'zinger_burger', R)]),
  P('psh2-bubble-brews', 'Bubble Brews', C, 'University Town, next to MFZ', F('iorc/bubble-brews-university-road'), [
    I('Ice cream (2 scoops)', 'ice_cream'), I('Oreo stick waffle', 'waffles'), I('Chocolate chip waffle bites', 'waffles'), I('Bubble tea', 'bubble_tea')]),
  P('psh2-crumble-university-road', 'Crumble', C, 'Arbab Plaza, Tehkal Payan, University Road', F('qubz/crumble-university-road-peshawar'), [
    I('Classic chocolate chip cookie', 'chocolate_chip_cookie', { servings: 1.5 }), I('Lotus lava cookie', 'chocolate_chip_cookie', { servings: 1.7 }),
    I('Kunafa double chocolate cookie', 'chocolate_chip_cookie', { servings: 1.7 }), I('Cookies n cream shake', 'milkshake'),
    I('Mango pineapple refresher', 'fresh_juice')]),
  P('psh2-amal-desserts', 'Amal Desserts', C, 'Town Tower, University Road; also Tipu Sultan Road (Saddar) and Hayatabad Phase 4', F('vusx/amal-desserts-vusx'), [
    I('Nutella filled donut', 'donut', { servings: 1.2 }), I('Custard filled donut', 'donut'), I('KitKat cake (slice)', 'cake_slice'),
    I('Red velvet pastry', 'pastry'), I('Cream puff', 'cream_roll'), I('Caramel sundae', 'sundae')]),
  P('psh2-laban-desserts', 'Laban Desserts', C, 'Town Chowk, next to 7 Eleven restaurant', F('r5se/laban-desserts'), [
    I('Lotus three milk cake (slice)', 'cake_slice', { servings: 1.2 }), I('Dream cake (slice)', 'cake_slice', { servings: 1.2 }),
    I('Cheesecake (slice)', 'cheesecake'), I('Fudge brownie', 'brownie'), I('Filled lotus donut', 'donut', { servings: 1.2 })]),
  P('psh2-7-eleven-continental-bbq', '7 Eleven Continental & BBQ', C, 'Town (next to Spin Jumat)', F('dzj2/7-eleven-continental-and-bbq'), [
    I('Chicken chow mein', 'chow_mein', R), I('Chicken Manchurian with rice', 'manchurian', R), I('Chicken shashlik with rice', 'chilli_chicken', R),
    I('Zinger burger', 'zinger_burger', R), I('Hot wings (6)', 'wings', R), I('Nuggets', 'nuggets', R)]),
  P('psh2-golden-gate-steak-house', 'Golden Gate Steak House', C, 'H-32-A Old Jamrud Road, University Town', F('k2ex/golden-gate-steak-house'), [
    I('Golden Gate special beef steak', 'steak', R), I('Golden Gate special chicken steak', 'grilled_chicken_meal', R),
    I('Top sirloin steak', 'steak', { ...R, servings: 1.2 }), I('Chicken corn soup', 'corn_soup', R), I('Finger fish', 'fried_fish', R),
    I('Crispy chicken burger', 'chicken_burger', R)]),
  P('psh2-heaffles-university-town', 'Heaffles', C, 'Old Jamrud Road, University Town (next to Chief Grill)', F('fq7d/heaffles'), [
    I('Signature smashed burger', 'beef_burger', R), I('Chicken strips with fries', 'nuggets', { ...R, servings: 1.5 }),
    I('Quesadilla', 'quesadilla', R), I('Chicken corn soup', 'corn_soup', R), I('Chicken fajita pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 })]),
  P('psh2-cafe-euro-sino', 'Cafe Euro Sino', C, 'Abdara Road opposite Shelton Rezidor, University Town', F('iqqi/cafe-euro-sino'), [
    I('Chicken chilli dry', 'chilli_chicken', R), I('Chicken Manchurian', 'manchurian', R), I('Eurosino special chow mein', 'chow_mein', R),
    I('Hot & sour soup', 'hot_sour_soup', R), I('Parmesan chicken panini', 'panini', R), I('Club sandwich', 'club_sandwich', R)]),
  P('psh2-salt-n-spice', 'Salt N Spice Restaurant', C, 'Old Bara Road, University Town', F('n4oo/salt-n-spice-restaurant'), [
    I('Chicken tikka pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Crispy burger', 'chicken_burger', R), I('Hot wings (6)', 'wings', R),
    I('French fries', 'fries', R), I('Super supreme pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 })]),
  P('psh2-ovenza', 'Ovenza', C, 'University Road, opposite Abdara Road BRT station', F('py1k/ovenza'), [
    I('Malai boti pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Crown crust pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }),
    I('Special manakish', 'manakish_cheese', R), I('Grilled sandwich', 'grilled_sandwich', R), I('Zinger burger', 'zinger_burger', R)]),
  P('psh2-burger-28', 'Burger 28', C, 'Mustafa Tower, Canal Road, behind University Town', F('fw72/burger-28-fw72'), [
    I('Zinger shawarma', 'shawarma', { ...R, servings: 1.3 }), I('Mighty Zinger', 'mighty_zinger', R), I('Zinger burger', 'zinger_burger', R),
    I('Zinger paratha', 'paratha_roll', { ...R, servings: 1.2 }), I('Loaded fries', 'loaded_fries', R)]),
  P('psh2-the-cafe-syntax', 'The Cafe Syntax', C, 'UTC Plaza II, University Road', F('b8da/the-cafe-syntax'), [
    I('Chicken corn soup', 'corn_soup', R), I('Buffalo wings (6)', 'wings', R), I('Zinger burger', 'zinger_burger', R),
    I('Club sandwich', 'club_sandwich', R), I('Chicken cheese sandwich', 'grilled_sandwich', R)]),
  P('psh2-uni-bites-pizzeria', 'Uni Bites Pizzeria', C, 'Near Forest Bazaar and Agriculture University', F('fnx1/uni-bites-pizzeria'), [
    I('Crown crust pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }), I('Chicken tikka pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Zinger burger', 'zinger_burger', R), I('Bihari roll', 'paratha_roll', R), I('Alfredo pasta', 'creamy_pasta', R)]),
  P('psh2-naan-sense-university-town', 'Naan Sense', C, 'University Town', 'https://www.dawn.com/news/1253921/naan-sense-the-new-hot-spot-in-peshawar', [
    I('Racket (naan stuffed with paneer and coriander)', 'cheese_naan', R), I('Dumper (Nutella naan)', 'cheese_naan', R), I('Karak chai', 'karak_chai')], CHECK),
  P('psh2-cafe-di-milano', 'Café di Milano', C, 'Basement, Amaan Center, University Road', Z('cafes-in-peshawar'), [
    I('Cappuccino', 'cappuccino'), I('Club sandwich', 'club_sandwich', R), I('Creamy chicken pasta', 'creamy_pasta', R)], CHECK),
  P('psh2-umr-chargha-house', 'UMR Chargha House', C, 'University of Peshawar, Dhobi Ghat gate (shop 14)', F('yq4a/umr-chargha-house-yq4a'), [
    I('Chargha (quarter)', 'chargha', { ...S, servings: 0.5 }), I('Chargha (half chicken)', 'chargha', S), I('Chicken pulao (plate)', 'chicken_pulao', S)], CHECK),

  // ---------- Hayatabad and Ring Road ----------
  P('psh2-grillzar-ring-road', 'Grillzar Restaurant', C, 'Ring Road, opposite HBK Hypermarket', F('eulb/grillzar-eulb'), [
    I('Mutton Shinwari karahi (per person)', 'mutton_karahi', { ...S, servings: 1.5 }), I('Chicken white karahi (per person)', 'white_karahi', { ...S, servings: 1.5 }),
    I('Mutton rosh (per person)', 'mutton_rosh', S), I('Chicken tikka', 'chicken_tikka', S), I('Malai boti', 'malai_boti', S),
    I('Grill fish', 'grilled_fish', R)]),
  P('psh2-jalil-restaurant-bbq-inn-hayatabad', 'Jalil Restaurant & Bar-B-Q Inn', C, 'Phase 3 Chowk, Hayatabad', Z('bbq-restaurants-near-me'), [
    I('Chicken tikka', 'chicken_tikka', S), I('Mutton tikka', 'lamb_tikka', S), I('Seekh kabab (2)', 'seekh_kebab', { ...S, servings: 2 }),
    I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.5 }), I('Naan', 'naan', { servings: 1.3 })], CHECK),
  P('psh2-karachi-biryani-murgh-pulao-hayatabad', 'Karachi Biryani & Murgh Pulao', C, 'Bismillah Market, Hayatabad Phase 4', F('jol1/karachi-biryani-and-murgh-pulao-jol1'), [
    I('Chicken biryani (plate)', 'chicken_biryani', { ...S, servings: 1.2 }), I('Murgh pulao (plate)', 'chicken_pulao', { ...S, servings: 1.2 }),
    I('Egg shami burger', 'anda_shami_burger', S), I('Chicken shawarma', 'shawarma', S), I('Paratha roll', 'paratha_roll', S), I('Raita', 'raita')]),
  P('psh2-charsadda-mota-chawal-hayatabad', 'Charsadda Mashahoor Mota Chawal', C, 'Round Chowk, Food Street, Hayatabad Phase 6', F('m30f/charsadda-mashahoor-mota-chawal'), [
    I('Charsadda mota chawal (plate)', 'beef_pulao', { ...S, servings: 1.2 }), I('Mota chawal (half plate)', 'beef_pulao', { ...S, servings: 0.7 }),
    I('Mota chawal (double plate)', 'beef_pulao', { ...S, servings: 2 })], CHECK),
  P('psh2-imran-corn-soup-hayatabad', 'Imran Special Chicken Corn Soup', C, 'Opposite Nawab Market, Hayatabad Phase 6', F('os92/imran-special-chicken-corn-soup-os92'), [
    I('Chicken corn soup with egg (glass)', 'corn_soup', { ...S, servings: 1.1 }), I('Chicken corn soup (glass)', 'corn_soup', S),
    I('Chicken corn soup with egg (pic / jug, per person of 3)', 'corn_soup', { ...S, servings: 1.1 })]),
  P('psh2-blaze-empire-hayatabad', 'Blaze Empire', C, 'Food Street, Hayatabad Phase 6', F('int9/blaze-empire'), [
    I('Chicken broast (2 pcs)', 'broast', S), I('Fire zinger burger', 'zinger_burger', S), I('Chicken tikka BBQ pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Chicken tempura', 'nuggets', R), I('Tower burger', 'mighty_zinger', S)]),
  P('psh2-ehsaan-juice-corner-hayatabad', 'Ehsaan Juice Corner', C, 'Sector F-8, Street 1, Hayatabad Phase 6', F('w9vs/ehsaan-juice-corner'), [
    I('Afghani jumbo burger', 'afghani_burger', { ...S, servings: 1.4 }), I('Afghani beef sausage burger', 'afghani_burger', { ...S, servings: 1.2 }),
    I('Crispy burger', 'chicken_burger', S), I('Fresh juice', 'fresh_juice'), I('Banana shake', 'milkshake')]),
  P('psh2-fuego-hayatabad', 'Fuego', C, 'F-7/1 Market, Hayatabad Phase 6', F('me6a/fuego-me6a'), [
    I('Chicken broast (2 pcs)', 'broast', R), I('Chicken chilli dry with rice', 'chilli_chicken', R), I('Chicken Manchurian with rice', 'manchurian', R),
    I('Chicken corn soup', 'corn_soup', R), I('Zinger shawarma', 'shawarma', { ...R, servings: 1.3 }), I('Chicken tikka pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 })]),
  P('psh2-delight-pizza-hayatabad', 'Delight Pizza', C, 'Street 10, Sector P-1, Hayatabad Phase 4', F('igqq/delight-pizza-igqq'), [
    I('Chicken supreme pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Crown pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }),
    I('Flaming wings (6)', 'wings', R), I('Mexican sandwich', 'grilled_sandwich', R), I('Nuggets', 'nuggets', R)]),
  P('psh2-the-tofu-kitchen-hayatabad', 'The Tofu Kitchen', C, 'Street 5, Sector E-7, Hayatabad Phase 7', F('fhd7/the-tofu-kitchen'), [
    I('Korean-style chow mein', 'chow_mein', R), I('Gochujang fire noodles', 'ramen', R), I('Dragon chicken with rice', 'chilli_chicken', R),
    I('Chicken Manchurian rice', 'manchurian', R), I('Korean fried rice', 'egg_fried_rice', R)], CHECK),
  P('psh2-wingfoo-chinese', 'Wingfoo Chinese Restaurant', C, 'University Road, next to Bait Al Arab Mandi', F('yyrt/wingfoo-chinese-restaurant'), [
    I('Hot & sour soup', 'hot_sour_soup', R), I('Steamed dumplings', 'dumplings', R), I('Chicken chilli dry', 'chilli_chicken', R),
    I('Chicken Manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R), I('Chicken chow mein', 'chow_mein', R)]),
  P('psh2-tgc-cafe-ring-road', 'TGC Cafe', C, 'Ring Road, next to Zaintara', F('h4bc/tgc-cafe-h4bc'), [
    I('Bihari kabab pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Anda shami burger', 'anda_shami_burger', R),
    I('Zinger burger', 'zinger_burger', R), I('Bihari roll', 'paratha_roll', R), I('Mango juice', 'fresh_juice')]),
  P('psh2-the-nook-cafe', 'The Nook Cafe', C, 'Uhad Tower, Shaheen Town (near Hayatabad Phase 3); The Nook Express on Shami Road', F('rdsq/the-nook-cafe'), [
    I('Dynamite prawns', 'dynamite_shrimp', R), I('Parmesan chicken', 'chicken_parmesan', R), I('Classic beef burger', 'beef_burger', R),
    I('Fettuccine Alfredo', 'creamy_pasta', R), I('Loaded cheese fries', 'loaded_fries', R), I('Nachos', 'nachos', R)]),

  // ---------- Warsak Road, Gulbahar, Dalazak Road, Charsadda Road, Faqirabad, Yakatoot ----------
  P('psh2-kababiyan-kabab-house-warsak', 'Kababiyan Kabab House & BBQ', C, 'Kababian, Warsak Road', F('cii5/kababiyan-kabab-house-and-bbq-cii5'), [
    I('Chapli kabab (sada)', 'chapli_kebab', { ...S, servings: 1.3 }), I('Chapli kabab with egg', 'chapli_kebab', { ...S, servings: 1.7 }),
    I('Degi chargha (half)', 'chargha', S), I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.5 }),
    I('Beef tikka (sada)', 'seekh_kebab', S), I('Daal mash fry (plate)', 'daal_mash', S)]),
  P('psh2-jan-kareems-kitchen-warsak', "Jan Kareem's Kitchen", C, 'Ashiq Baba Society near Warsak Garden, Warsak Road', F('hqdx/jan-kareems-kitchen-hqdx'), [
    I('Beef karahi (per person)', 'chicken_karahi', { ...S, servings: 1.5 }), I('Mutton qorma', 'mutton_qorma', S), I('Nihari', 'nihari', S),
    I('Beef paya', 'paye', S), I('Chicken biryani (plate)', 'chicken_biryani', S), I('Mewa channa (sada)', 'cholay', S)]),
  P('psh2-janan-biryani-warsak', 'Janan Biryani', C, 'Bangash Plaza, Warsak Road (opposite FATA Secretariat)', F('fkll/janan-biryani-fkll'), [
    I('Chicken biryani with raita (plate)', 'chicken_biryani', { ...S, servings: 1.2 }), I('Double sada biryani (plate)', 'chicken_biryani', { ...S, servings: 1.8 }),
    I('Raita', 'raita'), I('Namkeen mint lassi', 'salted_lassi')]),
  P('psh2-al-naseeb-biryani-warsak', 'Al-Naseeb Biryani & Beef Pulao', C, 'Warsak Road', F('tkrs/al-naseeb-biryani-and-beef-pulao-warsak-road-tkrs'), [
    I('Chicken biryani (plate)', 'chicken_biryani', { ...S, servings: 1.2 }), I('Plain biryani (plate)', 'chicken_biryani', { ...S, servings: 1.1 }),
    I('Beef pulao (plate)', 'beef_pulao', { ...S, servings: 1.2 }), I('Raita', 'raita')]),
  P('psh2-pizzanion-warsak', 'Pizzanion', C, 'Zaman Khalil Plaza, Warsak Road (opposite FATA Secretariat)', F('xhv5/pizzanion'), [
    I('Chicken fajita pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Calzone chunks', 'pizza_slice', { ...R, servings: 2 }),
    I('Flaming wings (6)', 'wings', R), I('Cheese sticks', 'mozzarella_sticks', R), I('Big crispy wrap', 'chicken_wrap', R)]),
  P('psh2-bake-with-zavi-warsak', 'Bake With Zavi', C, 'Babu Garhi Stop Chowk, Warsak Road', Z('bakeries-in-peshawar'), [
    I('Cake (slice)', 'cake_slice'), I('Brownie', 'brownie'), I('Cupcake', 'cupcake'), I('Cookie', 'chocolate_chip_cookie')], CHECK),
  P('psh2-desi-tarka-gulbahar', 'Desi Tarka', C, 'Hakeem Bukhari Colony, Gulbahar', F('l0ru/desi-tarka-l0ru'), [
    I('Chicken karahi (per person)', 'chicken_karahi', { ...R, servings: 1.5 }), I('Daal chawal (plate)', 'daal_masoor', { ...R, servings: 1.3 }),
    I('Kadhi pakora with rice', 'kadhi_pakora', R), I('Rice with saag', 'sarson_saag', R), I('Red beans curry', 'rajma', R), I('Chicken chow mein', 'chow_mein', R)]),
  P('psh2-hafiz-lahori-murgh-cholay-gulbahar', 'Hafiz Lahori Murgh Cholay', C, 'Gulbahar, next to Salman Bakers', F('occs/hafiz-lahori-murgh-cholay-gulbahar'), [
    I('Murgh chanay', 'cholay', S), I('Anda chanay', 'cholay', S), I('Beef nihari', 'nihari', S), I('Naan', 'naan', { servings: 1.3 })]),
  P('psh2-asghar-ali-juice-gulbahar', 'Asghar Ali Juice Shop', C, 'Sheikhabad Road, Gulbahar (opposite Lyceum School)', F('r96m/asghar-ali-juice-shop'), [
    I('Special fruit chaat', 'fruit_chaat', { servings: 1.3 }), I('Gol gappay (plate)', 'gol_gappay', S), I('Banana khajoor milkshake', 'milkshake', { servings: 1.2 }),
    I('Chicken biryani (plate)', 'chicken_biryani', S), I('Mint margarita', 'mint_lemonade')]),
  P('psh2-cafe-99-gulbahar', 'Cafe 99', C, 'Gul Plaza, Ishrat Cinema Chowk, Gulbahar 4', F('pgr5/cafe-99-pgr5'), [
    I('Cafe 99 special pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Crispy mayo burger', 'chicken_burger', R),
    I('Cheesy shawarma', 'shawarma', { ...R, servings: 1.2 }), I('Chicken fillet wrap', 'chicken_wrap', R)]),
  P('psh2-hunger-foods-gulbahar', 'Hunger Foods', C, 'Qamar Abbas Shaheed Road, Gulbahar 1', F('nzog/hunger-foods'), [
    I('Zinger burger', 'zinger_burger', S), I('Tower burger', 'mighty_zinger', S), I('Chicken nuggets (5)', 'nuggets', S), I('Fries', 'fries', S)]),
  P('psh2-city-food-court-gulbahar', 'City Food Court (Muhammad Abbas)', C, 'Dilazak Road, Gulbahar', W(10188247), [
    I('Kabuli pulao (plate)', 'kabuli_pulao', S), I('Beef tikka', 'seekh_kebab', S), I('Painda (meat broth over bread, per person)', 'nihari', { ...S, servings: 1.3 }),
    I('Reshmi kabab (2)', 'reshmi_kebab', S)], CHECK),
  P('psh2-baba-jaan-biryani-dalazak', 'Baba Jaan Biryani', C, 'Dalazak Road', F('hdg1/baba-jaan-biryani-hdg1'), [
    I('Chicken biryani (plate)', 'chicken_biryani', { ...S, servings: 1.2 }), I('Sada biryani (plate)', 'chicken_biryani', { ...S, servings: 1.1 }),
    I('Zarda', 'zarda'), I('Raita', 'raita')]),
  P('psh2-barkat-food-faqirabad', 'Barkat Food', C, 'Faqirabad No. 1, Dalazak Road', F('vkfh/barkat-food-vkfh'), [
    I('Anda paratha', 'anda_paratha', S), I('Omelette paratha', 'anda_paratha', { ...S, servings: 1.2 }), I('Khagina (masala eggs)', 'scrambled_eggs', S),
    I('Chicken karahi with 2 roti', 'chicken_karahi', { ...S, servings: 1.5 }), I('Yakhni gosht', 'yakhni', { servings: 1.5 }), I('Meetha paratha', 'paratha', S)]),
  P('psh2-buns-bunnies-dalazak', 'Buns Bunnies', C, 'Gul Abad, Dalazak Road', Z('bakeries-in-peshawar'), [
    I('Bun (sweet)', 'bread_slice', { servings: 2 }), I('Cake (slice)', 'cake_slice'), I('Patties', 'patties')], CHECK),
  P('psh2-grill-wraptor-zaryab-colony', 'Grill Wraptor', C, 'Zaryab Colony, Faqirabad Road', F('nhnl/grill-wraptor'), [
    I('Chicken paratha roll', 'paratha_roll', S), I('Malai boti paratha roll', 'paratha_roll', { ...S, servings: 1.2 }),
    I('Chicken jumbo paratha roll', 'paratha_roll', { ...S, servings: 1.5 }), I('Chicken biryani (plate)', 'chicken_biryani', S)]),
  P('psh2-burger-cottage-zaryab-colony', 'Burger Cottage (by Chief Burger)', C, 'Zaryab Colony', W(14112336), [
    I('Chicken burger', 'chicken_burger', R), I('Zinger burger', 'zinger_burger', R), I('Fries', 'fries', R)]),
  P('psh2-khanpur-sweets-bakers', 'Khanpur Sweets & Bakers', C, 'Charsadda Road, Haryana Payan; New Khanpur branch at Sardar Garhi BRT stop, GT Road', W(13902486), [
    I('Mithai (per piece)', 'mithai'), I('Halwa puri (breakfast plate)', 'halwa_puri', S), I('Cake (slice)', 'cake_slice'),
    I('Patties', 'patties'), I('Nimko (handful)', 'nimko')]),
  P('psh2-mr-khan-juice-yakatoot', 'Mr. Khan Juice & Fast Food', C, 'Opposite Yakatoot Police Station', F('pf5d/mr-khan-juice-and-fast-food-pf5d'), [
    I('Afghani burger', 'afghani_burger', { ...S, servings: 1.2 }), I('Egg shami burger', 'anda_shami_burger', S), I('Zinger burger', 'zinger_burger', S),
    I('Special falooda', 'falooda'), I('Mango juice', 'fresh_juice'), I('Banana juice (shake)', 'milkshake')]),
  P('psh2-kaliwal-khunduna-danishabad', 'Kaliwal Khunduna Hotel', C, 'Danishabad', F('fpqp/kaliwal-khunduna-hotel-branch-2'), [
    I('Bannu special painda (per person)', 'nihari', { ...S, servings: 1.3 }), I('Chapati', 'chapati_thin', { servings: 2 }),
    I('Raita', 'raita')], CHECK),

  // ---------- Fish centres (winter) ----------
  P('psh2-laram-ustad-fish', 'Laram Ustad Fish Center', C, 'Ghariza', W(13216973), [
    I('Fried fish (½ kg)', 'fried_fish', { ...S, servings: 2.7 }), I('Fried fish (¼ kg)', 'fried_fish', { ...S, servings: 1.35 }),
    I('Naan', 'naan', { servings: 1.3 })], CHECK),
  P('psh2-niazi-fish-point', 'Niazi Fish Point', C, 'Mian Gujjar Road', W(13216971), [
    I('Fried fish (½ kg)', 'fried_fish', { ...S, servings: 2.7 }), I('Fried fish (¼ kg)', 'fried_fish', { ...S, servings: 1.35 }),
    I('Naan', 'naan', { servings: 1.3 })], CHECK),
  P('psh2-sahar-gul-musafir-fish-bbq', 'Sahar Gul Musafir Fish & BBQ Center', C, 'Malakandher, Nasir Bagh Road', Z('fish-restaurants-near-me-peshawar'), [
    I('Fried fish (½ kg)', 'fried_fish', { ...S, servings: 2.7 }), I('Chicken tikka', 'chicken_tikka', S), I('Naan', 'naan', { servings: 1.3 })], CHECK),
  P('psh2-bab-e-khyber-fish', 'Bab E Khyber Fish Center', C, 'Jamrud Road side', Z('fish-restaurants-near-me-peshawar'), [
    I('Fried fish (½ kg)', 'fried_fish', { ...S, servings: 2.7 }), I('Fried fish (¼ kg)', 'fried_fish', { ...S, servings: 1.35 }),
    I('Naan', 'naan', { servings: 1.3 })], CHECK),
  P('psh2-the-highway-kitchen-kohat-road', 'The Highway Kitchen', C, 'AG Plaza, Sra Khawra, Kohat Road', W(14112340), [
    I('Chicken shawarma', 'shawarma', S), I('Zinger burger', 'zinger_burger', S), I('Fries', 'fries', S)], CHECK),

  // ---------- Blog-named spots with no exact address ----------
  P('psh2-bilal-chapli-kabab', 'Bilal Chapli Kabab', C, '', BP_STREET, [
    I('Chapli kabab', 'chapli_kebab', { ...S, servings: 1.3 }), I('Chapli kabab (2 kababs)', 'chapli_kebab', { ...S, servings: 2.6 }),
    I('Naan', 'naan', { servings: 1.3 })], CHECK),
  P('psh2-dam-pukht-khorak', 'Dam Pukht Khorak', C, '', BP_STREET, [
    I('Mutton dum pukht (per person)', 'dampukht', { ...S, servings: 1.5 }), I('Mutton dum pukht (½ kg, per person of 2)', 'dampukht', { ...S, servings: 1.8 }),
    I('Naan', 'naan', { servings: 1.3 })], CHECK),
  P('psh2-afghan-tikka-restaurant', 'Afghan Tikka Restaurant', C, '', BP_STREET, [
    I('Mantu (Afghan dumplings, plate)', 'dumplings', R), I('Mutton tikka', 'lamb_tikka', S), I('Kabuli pulao (plate)', 'kabuli_pulao', S)], CHECK),
];
