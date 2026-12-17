// Islamabad round 5: desi karahi/BBQ houses, Afghan and Arab places, cafés, fast food and sweets, plus fuller menus
// for Islamabad places already in the database (entries with `extends`). Researched Dec 2026 from the restaurants'
// own menus (Khoka Khola menu PDF, Haleem Ghar site), BlogPakistan menu posts (menu images and price tables, e.g. TKR,
// Kabul, Dera Daari, Savour Foods PDF, Butt Karahi, Bait Al Arab, Secret Sky, Red Apple, shawarma round-up) and
// Wanderlog place pages (the Google reviews and menu snippets they quote). Items are only ones these sources name.
// None of these places publishes nutrition, so every item is a QK estimate from the closest dish model, scaled to the
// portion the menu states. S = heavy oil/ghee (karahi, BBQ, nihari, halwa puri, street fry); R = normal restaurant.
// Places marked `check` were weakly sourced (few named items, review-only menus or an old post).
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const BP = (slug) => `https://blogpakistan.pk/${slug}/`;
const C = 'Islamabad';

export const ISB5_PLACES = [
  // ======================= Desi: karahi, BBQ, Peshawari =======================
  P('tkr-tahir-khan-isb5', 'TKR (Tahir Khan Restaurant)', C, 'Afridi Plaza, Main Lehtrar Rd; near Pakistan Monument, Shakarparian', BP('tkr-complete-menu'), [
    I('Lahori chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }),
    I('Lahori mutton karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }),
    I('Chicken white karahi (per person)', 'white_karahi', { ...S, servings: 1.0 }),
    I('Chicken makhni karahi (per person)', 'butter_chicken', { ...S, servings: 1.3 }),
    I('Special Sulemani karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }),
    I('Chicken namkeen karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }),
    I('Beef seekh kabab karahi (per person)', 'seekh_kebab', { ...S, servings: 3 }), // TODO dish: seekh kebab karahi
    I('Hyderabadi chicken handi (per person)', 'chicken_handi', { ...R, servings: 1.2 }),
    I('Handi gosht laziz (per person)', 'mutton_qorma', { ...R, servings: 1.2 }),
    I('Dall karahi', 'daal_makhani', R), I('Palak paneer', 'palak_paneer', R), I('Mix vegetable', 'mix_sabzi', R),
    I('Brain masala', 'magaz_masala', S), // TODO dish: maghaz masala
    I('Tawa karahi qeema', 'qeema', { ...S, servings: 1.2 }), I('Lakshami tawa chicken', 'tawa_chicken', S),
    I('Mutton chops masala (4 pcs)', 'mutton_chops', { ...S, servings: 4 }),
    I('Naurattan biryani', 'chicken_biryani', R), I('Hyderabadi chicken biryani', 'chicken_biryani', R),
    I('Kabuli pulao (beef)', 'kabuli_pulao', { ...R, servings: 1.2 }),
    I('Namkeen lamb rosh (1 kg, serves 4)', 'mutton_rosh', { ...S, servings: 4 }),
    I('Dum pukht (2 kg with rice, serves 6–8)', 'dampukht', { ...S, servings: 10 }),
    I('Chapli kabab special (half kg)', 'chapli_kebab', { ...S, servings: 2.2 }),
    I('Shinwari lamb tikka (1 kg, serves 4)', 'lamb_tikka', { ...S, servings: 3.5 }),
    I('Chicken malai boti (12)', 'malai_boti', { ...S, servings: 1.6 }), I('Chicken achari boti (12)', 'chicken_boti', { ...S, servings: 2.4 }),
    I('Chicken tikka (2 pcs)', 'chicken_tikka', { ...S, servings: 2 }), I('Beef seekh (6)', 'seekh_kebab', { ...S, servings: 5 }),
    I('Chicken seekh (6)', 'seekh_kebab', { ...S, servings: 4.5 }), I('Chicken angara (full)', 'chargha', { ...S, servings: 2 }),
    I('Makrani fish tikka (8)', 'grilled_fish', { ...S, servings: 1.5 }), I('Lahori fried fish (pao)', 'fried_fish', { ...S, servings: 1.6 }),
    I('Trout fry (per kg)', 'fried_fish', { ...S, servings: 5 }),
    I('Chicken manchurian', 'manchurian', R), I('Chicken chowmein', 'chow_mein', R), I('Egg fried rice', 'egg_fried_rice', R),
    I('Chicken corn soup (family bowl)', 'corn_soup', { ...R, servings: 4 }), I('Roghni naan', 'roghni_naan'), I('Kalwangi naan', 'naan'),
    I('Kheer', 'kheer'), I('Lahori badami kulfi', 'kulfi'), I('Sweet lassi', 'sweet_lassi'), I('Peshawari kahwa (cup)', 'kehwa')]),

  P('butt-karahi-f8-isb5', 'Butt Karahi (F-8 Markaz)', C, 'F-8 Markaz', BP('best-chicken-karahi-in-islamabad'), [
    I('Desi chicken karahi (½ kg, serves 2)', 'chicken_karahi', { ...S, servings: 2.8 }),
    I('Chicken karahi broiler (1 kg, serves 4)', 'chicken_karahi', { ...S, servings: 5.6 }),
    I('Mutton karahi (½ kg, serves 2)', 'mutton_karahi', { ...S, servings: 2.8 }),
    I('Fish tikka (8 pcs)', 'grilled_fish', { ...S, servings: 1.5 }), I('Grill fish (per kg)', 'grilled_fish', { ...S, servings: 4 }),
    I('Chicken kabab (4)', 'seekh_kebab', { ...S, servings: 3.5 }), I('Beef kabab (4)', 'seekh_kebab', { ...S, servings: 4 }),
    I('Reshmi kabab (4)', 'reshmi_kebab', { ...S, servings: 1.5 }), I('Chicken boti (12)', 'chicken_boti', { ...S, servings: 2.4 }),
    I('Malai boti plate (12)', 'malai_boti', { ...S, servings: 1.6 }), I('Chicken tikka', 'chicken_tikka', S),
    I('Mutton champ plate (6)', 'mutton_chops', { ...S, servings: 6 }), I('Full chargha namkeen', 'chargha', { ...S, servings: 2 }),
    I('Special taka tak (per plate)', 'takatak', S), // TODO dish: taka tak (gurda kapura)
    I('Qeema fry (½ kg)', 'qeema', { ...S, servings: 2 }), I('Chicken tawa piece', 'tawa_chicken', S),
    I('Chicken handi (per person)', 'chicken_handi', { ...S, servings: 1.2 }), I('Chicken jalfrezi', 'chicken_jalfrezi', S),
    I('Sada roti', 'tandoori_roti'), I('Sada naan', 'naan'), I('Roghni naan', 'roghni_naan'), I('Garlic naan', 'garlic_naan'),
    I('Cheese naan', 'cheese_naan'), I('Qeema naan', 'cheese_naan', { servings: 1.1 }), // TODO dish: qeema naan
    I('Raita', 'raita'), I('Salad', 'salad')]),

  P('karahi-boys-isb5', 'Karahi Boys', C, 'Bhittai Rd, F-7 Markaz', BP('karahi-boys-islamabad'), [
    I('White karahi (per person)', 'white_karahi', { ...S, servings: 1.0 }), I('Mutton karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }),
    I('Seekh kebab (2)', 'seekh_kebab', { ...S, servings: 2 }), I('Malai boti (plate)', 'malai_boti', S),
    I('Badami boti (plate)', 'malai_boti', S)], { check: true }),

  P('sufi-shinwari-isb5', 'Sufi Shinwari', C, 'F-8 Markaz', BP('mutton-karahi-in-islamabad'), [
    I('Chicken white karahi (per person)', 'white_karahi', { ...S, servings: 1.0 }),
    I('Chicken boneless karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }),
    I('Lamb namkeen karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }),
    I('Namkeen tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }), I('Naan', 'naan')], { check: true }),

  P('dawat-g8-isb5', 'Dawat Restaurant (G-8)', C, 'G-8 Markaz', W(9620421), [
    I('Shinwari karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }), I('Tawa tali machli (pao)', 'fried_fish', { ...S, servings: 1.6 }),
    I('Naan', 'naan')], { check: true }),

  P('dera-pashtun-isb5', 'Dera Pashtun Restaurant', C, 'Saidpur model village', W(3064069), [
    I('Namkeen karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }), I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }),
    I('Beef steak', 'steak', R), I('Naan', 'naan'), I('Green tea (kehwa)', 'kehwa')], { check: true }),

  P('tlt-last-tribe-isb5', 'TLT - The Last Tribe', C, 'Level 5, The Olympus, F-11 Markaz', W(9880102), [
    I('Kabuli pulao', 'kabuli_pulao', { ...R, servings: 1.2 }), I('Namkeen karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }),
    I('Dum pukht (per plate)', 'dampukht', { ...S, servings: 1.3 }), I('Chapli kebab', 'chapli_kebab', S),
    I('Gulab jamun (2)', 'gulab_jamun', { servings: 2 }), I('Naan', 'naan')], { check: true }),

  P('mirchi-360-isb5', 'Mirchi 360', C, 'Main Service Rd E, F-10/3 Markaz', W(9714939), [
    I('Matka biryani', 'chicken_biryani', { ...R, servings: 1.2 }), I('Chicken makhni handi (per person)', 'butter_chicken', { ...R, servings: 1.2 }),
    I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }), I('Wings (6)', 'wings', R), I('Naan', 'naan')], { check: true }),

  P('rewayat-isb5', 'Rewayat', C, 'Shop 16, Al Hameed Mall, Warsak Rd, G-11 Markaz', W(3064120), [
    I('Chicken handi (per person)', 'chicken_handi', { ...R, servings: 1.2 }), I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }),
    I('Chicken biryani', 'chicken_biryani', R), I('BBQ platter (per person)', 'mixed_grill', { ...S, servings: 0.8 }),
    I('Thali (per person)', 'daal_makhani', { ...R, servings: 2.5 }), // TODO dish: desi thali
    I('Sweet lassi', 'sweet_lassi')], { check: true }),

  P('orchid-grill-isb5', 'Orchid Grill', C, 'Muzaffar Chambers, F-7/1 Blue Area', BP('best-restaurants-in-islamabad-blue-area'), [
    I('Chicken makhani karahi (per person)', 'butter_chicken', { ...S, servings: 1.3 }), I('Chicken tikka', 'chicken_tikka', S),
    I('Seekh kebab (2)', 'seekh_kebab', { ...S, servings: 2 }), I('Naan', 'naan')], { check: true }),

  P('pakistan-restaurant-golra-isb5', 'Pakistan Restaurant (Golra Mor)', C, 'Golra Mor, Main Peshawar Rd, H-13 (24 hours)', BP('24-hours-open-restaurants-in-islamabad'), [
    I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }), I('Chicken korma', 'chicken_qorma', S),
    I('Chanay', 'cholay', S), I('Daal', 'daal_chana', S), I('Lobia', 'rajma', S), I('Paye', 'paye', { ...S, servings: 1.6 }),
    I('Anda paratha (breakfast)', 'anda_paratha', S), I('Roti', 'tandoori_roti')], { check: true }),

  P('sukoon-karahi-isb5', 'Sukoon Karahi', C, 'G-9 Markaz (24 hours)', BP('24-hours-open-restaurants-in-islamabad'), [
    I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }), I('Mutton karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }),
    I('Naan', 'naan')], { check: true }),

  P('chacha-jee-centaurus-isb5', 'Chacha Jee (Centaurus)', C, 'Food court, Centaurus Mall, F-8/4', BP('biryani-in-islamabad'), [
    I('BBQ thali (per person)', 'mixed_grill', { ...S, servings: 0.9 }), I('Beef biryani', 'mutton_biryani', R), // TODO dish: beef biryani
    I('Chicken biryani', 'chicken_biryani', R), I('Prawn biryani', 'chicken_biryani', { ...R, servings: 0.95 }), // TODO dish: prawn biryani
    I('Naanwich (seekh kebab in naan)', 'bun_kebab', { ...S, servings: 1.4 })], { check: true }),

  P('adans-cafe-pwd-isb5', "Adan's Cafe", C, 'PWD Housing Society', BP('biryani-in-islamabad'), [
    I('Chicken biryani (basmati, with raita and salad)', 'chicken_biryani', { ...R, servings: 1.2 }), I('Raita', 'raita'), I('Salad', 'salad')], { check: true }),

  P('karims-cafe-f7-isb5', "Karim's Cafe", C, 'F-7 Markaz', BP('restaurants-in-islamabad-f7'), [
    I('Mughlai chicken handi (per person)', 'chicken_handi', { ...R, servings: 1.2 }), I('Palak paneer', 'palak_paneer', R),
    I('Thali platter (per person)', 'chicken_qorma', { ...R, servings: 2 }), // TODO dish: desi thali
    I('Naan', 'naan')], { check: true }),

  // ======================= Afghan =======================
  P('janaan-f10-isb5', 'Janaan Restaurant', C, 'Corner plot, F-10 Markaz', BP('best-afghan-food-in-islamabad-menu-locations-specialities'), [
    I('Shahi platter (per person)', 'mixed_grill', { ...S, servings: 1.0 }), I('Lamb rosh (per plate)', 'mutton_rosh', S),
    I('Mutton rosh (per plate)', 'mutton_rosh', S), I('Mutton tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }),
    I('Kabuli pulao', 'kabuli_pulao', { ...R, servings: 1.2 }), I('Chicken dum pukht (per plate)', 'dampukht', { ...S, servings: 1.2 }),
    I('Afghani chicken boti (seekh)', 'chicken_boti', S), I('Afghani naan', 'naan', { servings: 1.2 })], { check: true }),

  P('afghan-restaurant-g9-isb5', 'Afghan Restaurant (G-9)', C, 'Shadab Plaza, G-9 Markaz', BP('best-afghan-food-in-islamabad-menu-locations-specialities'), [
    I('Kabuli pulao', 'kabuli_pulao', { ...R, servings: 1.2 }), I('Koila karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }),
    I('Afghani naan', 'naan', { servings: 1.2 })], { check: true }),

  P('balana-afghan-isb5', 'Balana Afghan Restaurant', C, 'Ayub Market, F-8', BP('best-afghan-food-in-islamabad-menu-locations-specialities'), [
    I('Afghani tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }), I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }),
    I('Kabuli pulao', 'kabuli_pulao', { ...R, servings: 1.2 }), I('Afghani naan', 'naan', { servings: 1.2 })], { check: true }),

  P('sultans-afghan-isb5', "Sultan's Afghan Cuisine", C, 'Roomy Signature Hotel, F-6 Markaz', BP('best-afghan-food-in-islamabad-menu-locations-specialities'), [
    I('Lamb ribs (per plate)', 'mutton_chops', { ...S, servings: 4 }), I('Kabuli pulao', 'kabuli_pulao', { ...R, servings: 1.2 }),
    I('Afghani naan', 'naan', { servings: 1.2 })], { check: true }),

  P('kabul-balkh-g13-isb5', 'Kabul Balkh Restaurant', C, 'Street 108, G-13', BP('best-afghan-food-in-islamabad-menu-locations-specialities'), [
    I('KBR special pulao', 'kabuli_pulao', { ...R, servings: 1.4 }), I('Namkeen tikka (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }),
    I('Afghani naan', 'naan', { servings: 1.2 })], { check: true }),

  P('balkh-f10-isb5', 'Balkh Restaurant', C, 'Tariq Market, Street 14, F-10/2', BP('best-afghan-food-in-islamabad-menu-locations-specialities'), [
    I('Afghani burger', 'afghani_burger', S), I('Chicken roast (quarter)', 'chargha', { ...S, servings: 0.5 }),
    I('Mantoo (beef dumplings)', 'dumplings', R), // TODO dish: mantu
    I('Afghani boti (seekh)', 'chicken_boti', S), I('Kabuli pulao', 'kabuli_pulao', { ...R, servings: 1.2 })], { check: true }),

  P('kabul-mazar-isb5', 'Kabul Mazar Restaurant', C, 'Street 55, Peshawar Mor, G-9/4', BP('best-afghan-food-in-islamabad-menu-locations-specialities'), [
    I('Kabuli pulao', 'kabuli_pulao', { ...R, servings: 1.2 }), I('Mutton do payaza (per person)', 'mutton_qorma', { ...S, servings: 1.2 }),
    I('Kabab (seekh, 2)', 'seekh_kebab', { ...S, servings: 2 }), I('Afghani naan', 'naan', { servings: 1.2 })], { check: true }),

  // ======================= Arab / mandi / shawarma =======================
  P('bait-al-arab-mandi-f7-isb5', 'Bait Al Arab Mandi (F-7)', C, '2nd floor, 6-B Bhittai Rd, F-7 Markaz', BP('restaurants-in-islamabad-f7'), [
    I('Chicken mandi (quarter, 1 person)', 'chicken_mandi', R), I('Chicken mandi (half, 2 persons)', 'chicken_mandi', { ...R, servings: 2 }),
    I('Chicken madbi (quarter)', 'chicken_mandi', R), // TODO dish: madbi (stone-grilled) mandi
    I('Grilled chicken mandi (quarter)', 'chicken_mandi', R), I('Mutton mandi (half, 2 persons)', 'lamb_mandi', { ...R, servings: 2 }),
    I('Lamb madbi (1 person)', 'lamb_mandi', R), I('Grilled fish mandi', 'fish_machboos', R), I('Fish madbi', 'fish_machboos', R),
    I('Mandi rice with mix BBQ (quarter)', 'mixed_grill', { ...R, servings: 1.2 }),
    I('Mutton sareed (quarter)', 'aloo_gosht', { ...R, servings: 1.5 }), // TODO dish: thareed (bread in lamb stew)
    I('Mutton hareesa (half kg)', 'harees', { ...R, servings: 1.7 }),
    I('Chicken kufta kabab (4)', 'koobideh_kebab', { ...R, servings: 1.5 }), I('Kufta Adan kabab (4)', 'koobideh_kebab', { ...R, servings: 1.5 }),
    I('Shish tawook (12 pcs)', 'shish_tawook', { ...R, servings: 1.5 }), I('Chicken boti (6)', 'chicken_boti', { ...R, servings: 1.2 }),
    I('Mutton chops (half)', 'mutton_chops', { ...R, servings: 3 }), I('Grilled fish', 'grilled_fish', R),
    I('Mutton yakhni', 'yakhni', { servings: 1.5 }), I('Lentil soup', 'tomato_soup', R), // TODO dish: lentil soup
    I('Oats soup', 'cream_soup', R), I('Fish & chips', 'fish_and_chips', R), I('Fries', 'fries'),
    I('Mix mezze platter', 'hummus', { ...R, servings: 1.8 }), I('Fattoush', 'fattoush', R), I('Hummus', 'hummus', R),
    I('Moutabal', 'mutabbal', R), I('Tabola', 'tabbouleh', R), I('Cucumber with yogurt', 'raita', { servings: 1.5 }),
    I('Basbousa', 'cake_slice'), // TODO dish: basbousa
    I('Kunafa (cheese)', 'kunafa'), I('Kunafa (Nutella)', 'kunafa', { servings: 1.15 }), I('Sulemani chai', 'chai_no_sugar'),
    I('Arabic qahwa', 'espresso')]),

  P('bait-shawarma-isb5', 'Bait Shawarma', C, 'F-10 Markaz, F-10/3', BP('best-shawarmas-in-islamabad'), [
    I('Chicken shawarma (small)', 'shawarma', { servings: 0.7 }), I('Chicken shawarma (medium)', 'shawarma'),
    I('Chicken shawarma (large)', 'shawarma', { servings: 1.4 }), I('Chicken shawarma (jumbo)', 'shawarma', { servings: 1.8 }),
    I('Lamb shawarma (medium)', 'shawarma', { servings: 1.1 }), I('Lamb shawarma (jumbo)', 'shawarma', { servings: 2 }),
    I('Fries', 'fries'), I('Shake', 'milkshake')]),

  P('turkish-doner-f10-isb5', 'Turkish Doner and Shawarma', C, 'F-10 Markaz', BP('best-shawarmas-in-islamabad'), [
    I('Chicken doner wrap', 'doner_kebab'), I('Mix doner wrap', 'doner_kebab', { servings: 1.1 }), I('Beef doner wrap', 'doner_kebab', { servings: 1.1 }),
    I('Shish tauq BBQ', 'shish_tawook'), I('Chicken doner platter', 'doner_kebab', { servings: 1.6 }),
    I('Mix doner platter', 'doner_kebab', { servings: 2.2 })]),

  P('syrian-shawarma-guys-isb5', 'The Syrian Shawarma Guys', C, 'F-8 Markaz, near Butt Karahi', BP('best-shawarmas-in-islamabad'), [
    I('Syrian shawarma sarookh', 'shawarma', { servings: 1.2 }), I('Sheesh touq shawarma', 'shawarma'),
    I('Syrian veal shawarma', 'shawarma', { servings: 1.1 }), I('Veal steakhouse shawarma', 'shawarma', { servings: 1.2 })]),

  P('wraplab-i8-isb5', 'Wraplab', C, 'Ground floor, Pakland City Centre, I-8 Markaz', W(11597375), [
    I('Shawarma Al Arab (chicken)', 'shawarma'), I('Shawarma Al Arab (beef)', 'shawarma', { servings: 1.1 }),
    I('Hummus', 'hummus'), I('Shawarma platter', 'shawarma', { servings: 1.8 }), I('Burger', 'chicken_burger')], { check: true }),

  P('albaik-pakistan-i8-isb5', 'Albaik Pakistan', C, 'Lower ground, Phantom Plaza, I-8 Markaz', W(10233566), [
    I('Fried chicken (4 pcs) with fries and garlic sauce', 'fried_chicken', { servings: 4 }), I('Garlic sauce (toum)', 'toum'),
    I('Fish and chips', 'fish_and_chips'), I('Chicken mandi', 'chicken_mandi'), I('Chicken burger', 'chicken_burger')], { check: true }),

  // ======================= Upscale / mixed =======================
  P('dera-daari-isb5', 'Dera Daari', C, 'Plot 8, Service Rd North, D-12 / C-12 (Margalla Rd)', BP('dera-daari-islamabad'), [
    I('Supreme nachos', 'nachos'), I('Buffalo wings (6)', 'wings'), I('Dynamite chicken', 'dynamite_shrimp', { servings: 0.9 }),
    I('Loaded fries', 'loaded_fries'), I('Dumplings', 'dumplings'), I('Sliders (3)', 'beef_burger', { servings: 1.2 }),
    I('Caesar salad with grilled chicken', 'caesar_salad'), I('Fattoush', 'fattoush'), I('Club sandwich', 'club_sandwich'),
    I('Philly cheese steak sandwich', 'panini', { servings: 1.1 }), I('Prime bull burger (150 g)', 'beef_burger'),
    I('Buttermilk chicken burger', 'zinger_burger'), I('Fettuccine alfredo', 'creamy_pasta'), I('4-cheese lasagne', 'lasagna'),
    I('Beef medallion with pepper sauce', 'steak', { servings: 1.1 }), I('Grilled chicken with mushroom sauce', 'grilled_chicken_meal'),
    I('Parmesan chicken with pasta', 'chicken_parmesan'), I('Chicken tikka pizza (medium)', 'pizza_slice', { servings: 6 }),
    I('BBQ platter (per person)', 'mixed_grill', { ...S, servings: 0.9 }), I('Chicken tikka boti (seekh)', 'chicken_boti', S),
    I('Cheese malai boti (plate)', 'malai_boti', { ...S, servings: 1.1 }), I('Chicken Bihari boti (plate)', 'behari_boti', S),
    I('Reshmi seekh (plate)', 'reshmi_kebab', S), I('Beef seekh (2)', 'seekh_kebab', { ...S, servings: 2 }),
    I('Gola kebab (plate)', 'gola_kebab', S), I('Chicken tikka piece', 'chicken_tikka', S),
    I('Special biryani', 'chicken_biryani', R), I('Kabuli pulao', 'kabuli_pulao', R),
    I('Chicken hari mirch qeema', 'qeema', S), I('Shahi daal maash', 'daal_mash', R), I('Palak paneer', 'palak_paneer', R),
    I('Painda / sobat (per person)', 'dampukht', { ...S, servings: 1.5 }), // TODO dish: painda (bread in lamb broth)
    I('Cheese naan', 'cheese_naan'), I('Roghni naan', 'roghni_naan'), I('Zeera raita', 'raita'),
    I('Hot & sour soup', 'hot_sour_soup'), I('Chicken chilli dry', 'chilli_chicken'), I('Chicken chow mein', 'chow_mein'),
    I('Egg fried rice', 'egg_fried_rice')], { check: true }),

  P('secret-sky-f7-isb5', 'Secret Sky', C, 'F-7/2', BP('restaurants-in-islamabad-f7'), [
    I('Hot & sour soup', 'hot_sour_soup'), I('Mushroom soup', 'cream_soup'), I('Masala fries', 'fries'), I('Loaded fries', 'loaded_fries'),
    I('Chicken strips', 'nuggets'), I('Garlic bread basket', 'garlic_bread'), I('Nachos', 'nachos'),
    I('Honey BBQ wings', 'wings'), I('Hot buffalo wings', 'wings'), I('Secret star burger (beef)', 'beef_burger', { servings: 1.2 }),
    I('Jalapeño chicken burger', 'zinger_burger'), I('Mac n cheese burger', 'beef_burger', { servings: 1.4 }),
    I('Double decker beef burger', 'beef_burger', { servings: 1.6 }), I('Chicken chowmein', 'chow_mein'), I('Kung pao chicken', 'chilli_chicken'),
    I('Beef chilli dry', 'chilli_chicken', { servings: 1.1 }), I('Fried rice', 'egg_fried_rice'), I('Mac n cheese', 'mac_and_cheese'),
    I('Alfredo pasta', 'creamy_pasta'), I('Chicken tikka panini', 'panini'), I('Club sandwich', 'club_sandwich'),
    I('Black pepper steak', 'steak'), I('Mushroom grilled chicken steak', 'grilled_chicken_meal'),
    I('Parmo hot chicken (fried)', 'chicken_parmesan', { servings: 1.1 }), I('Chicken a la kiev', 'chicken_parmesan'),
    I('Chicken cheese paratha', 'paratha_roll', S), I('Aloo cheese paratha', 'aloo_paratha', { ...S, servings: 1.2 }), I('Nutella paratha', 'paratha', { servings: 1.6 }),
    I('Reshmi kabab (4)', 'reshmi_kebab', { ...S, servings: 1.5 }), I('Gola kabab (4)', 'gola_kebab', { ...S, servings: 1.2 }),
    I('Malai boti (6)', 'malai_boti', S), I('Chicken tikka (leg)', 'chicken_tikka', S), I('Chicken tikka (breast)', 'chicken_tikka_chest', S),
    I('Fish & chips', 'fish_and_chips')]),

  P('english-table-isb5', 'The English Table', C, 'DHA Phase 5', W(10717977), [
    I('Pancakes', 'pancakes'), I('Eggs benedict', 'eggs_benedict'), I('French toast', 'french_toast'),
    I('Fish and chips', 'fish_and_chips'), I('Steak', 'steak')], { check: true }),

  P('oy-steaks-isb5', 'OY Steaks', C, 'F-6/2', W(5101710), [
    I('Steak with chimichurri', 'steak', { servings: 1.2 }), I('Churrasco (mixed grill)', 'steak', { servings: 1.5 }),
    I('Mashed potatoes', 'mashed_potatoes')], { check: true }),

  // ======================= Fast food =======================
  P('savour-blue-area-isb5', 'Savour Foods (Blue Area & Melody)', C, 'Fortune Plaza, Jinnah Ave, G-7/2 Blue Area; Melody Market, G-6', 'https://blogpakistan.pk/wp-content/uploads/2022/10/Savour-Foods-Islamabad-Menu.pdf', [
    I('Single pulao kabab (rice, 1 chicken piece, 2 shami kababs)', 'chicken_pulao', { ...S, servings: 1.3 }),
    I('Single pulao without kabab', 'chicken_pulao', { ...S, servings: 1.0 }),
    I('Special pulao kabab (rice, 2 chicken pieces, 2 shami kababs)', 'chicken_pulao', { ...S, servings: 1.7 }),
    I('Pulao kabab (rice + 2 shami)', 'chicken_pulao', { ...S, servings: 1.1 }), I('Plain pulao with salad and raita', 'matar_pulao', S),
    I('Shami kabab (1)', 'shami_kebab', S), I('Chicken piece (steamed quarter)', 'roast_chicken', { servings: 0.5 }),
    I('Chicken roast (half)', 'roast_chicken', { servings: 1 }), I('Chicken roast (full)', 'roast_chicken', { servings: 2 }),
    I('Zarda', 'zarda'), I('Kheer (single)', 'kheer'), I('Kheer box (3 servings)', 'kheer', { servings: 3 }),
    I('Mint margarita', 'mint_lemonade'), I('Qehwa', 'kehwa'), I('Tea', 'chai'), I('Cold drink (500 ml)', 'cola', { servings: 1.4 }),
    I('Krispo zinger burger', 'zinger_burger'), I('Krispo chicken burger', 'chicken_burger'), I('Krispo wings (6)', 'wings'),
    I('Krispo chicken piece', 'fried_chicken'), I('Krispo broast (half)', 'broast', { servings: 2 }),
    I('French fries', 'fries'), I('Hot shot (15 pcs)', 'nuggets', { servings: 1.5 })]),

  P('red-apple-isb5', 'Red Apple', C, 'F-10 Markaz; F-6 Markaz', BP('red-apple-menu-and-prices-fresh-fast-tasty'), [
    I('Chicken corn soup', 'corn_soup'), I('Hot & sour soup', 'hot_sour_soup'), I('Chili potatoes', 'fries', { servings: 1.2 }),
    I('Popcorn chicken', 'nuggets'), I('Fish and chips', 'fish_and_chips'), I('Kung pao chicken', 'chilli_chicken'),
    I('Chicken shashlik with rice', 'chilli_chicken', { servings: 1.0 }), I('Chicken manchurian with rice', 'manchurian', { servings: 1.6 }),
    I('Crispy chicken chili dry with rice', 'chilli_chicken', { servings: 1.6 }), I('Mongolian beef', 'chilli_chicken', { servings: 1.1 }),
    I('Chicken chowmein', 'chow_mein'), I('Egg fried rice', 'egg_fried_rice'), I('Daal special handi', 'daal_makhani'),
    I('Chicken reshmi roll', 'paratha_roll', S), I('Beef behari roll', 'paratha_roll', { ...S, servings: 1.05 }),
    I('Chicken malai boti roll', 'paratha_roll', S), I('Chicken tikka', 'chicken_tikka', S), I('Chicken boti (seekh)', 'chicken_boti', S),
    I('Reshmi kabab', 'reshmi_kebab', S), I('Malai boti', 'malai_boti', S), I('Bihari boti', 'behari_boti', S),
    I('Masala fries', 'fries'), I('Cheese fries', 'loaded_fries'), I('Club sandwich', 'club_sandwich'),
    I('Grilled chicken sandwich', 'grilled_sandwich'), I('Regular chicken burger', 'chicken_burger'), I('Crispy chicken burger', 'zinger_burger'),
    I('Beef cheeseburger', 'beef_burger'), I('Crispy wings', 'wings'), I('Crispy broast (quarter)', 'broast'),
    I('Sweet lassi', 'sweet_lassi'), I('Mango smoothie', 'smoothie'), I('Banana split', 'sundae', { servings: 1.3 })], { check: true }),

  P('dope-i8-isb5', 'Dope', C, 'Shop 7, VIP Plaza, I-8 Markaz', BP('dope-fast-food-restaurant-in-i8-markaz-islamabad'), [
    I('Cheese sticks', 'mozzarella_sticks'), I('Behari roll', 'paratha_roll', S), I('Saucy wings', 'wings'), I('Kebab bites', 'seekh_kebab', { servings: 2 }),
    I('Tikka pizza (medium)', 'pizza_slice', { servings: 6 }), I('Fajita pizza (medium)', 'pizza_slice', { servings: 6 }),
    I('Cheese lover pizza (medium)', 'cheesy_pizza_slice', { servings: 6 }), I('Pepperoni pizza (medium)', 'pizza_slice', { servings: 6 }),
    I('Behari kebab square pizza (kabab-filled crust, medium)', 'cheesy_pizza_slice', { servings: 6.5 }),
    I('Classico zinger', 'zinger_burger'), I('Supreme Classico zinger', 'mighty_zinger'), I('The Hypebeast (beef)', 'beef_burger', { servings: 1.3 }),
    I('The Lava Monster', 'beef_burger', { servings: 1.4 }), I('Lil Champ', 'chicken_burger', { servings: 0.8 }),
    I('Euro sandwich', 'grilled_sandwich'), I('Mexican sandwich', 'grilled_sandwich'), I('Pizza stacker', 'panini', { servings: 1.1 })]),

  P('tayto-f6-isb5', 'Tayto', C, 'Mount View Plaza, F-6 Markaz', W(11932482), [
    I('Smash burger', 'beef_burger'), I('Zinger burger', 'zinger_burger'), I('Wings platter', 'wings', { servings: 1.5 }),
    I('Half peri peri chicken', 'peri_peri_chicken', { servings: 1.0 }), I('Chicken parmesan', 'chicken_parmesan'),
    I('Chicken tenders', 'nuggets', { servings: 1.2 }), I('Fish and chips', 'fish_and_chips'), I('Penne pasta', 'creamy_pasta'),
    I('Peach iced tea', 'iced_tea')], { check: true }),

  P('dainty-f8-isb5', 'Dainty Fast Food', C, 'Kashif Plaza, F-8 Markaz', W(7624388), [
    I('Chicken burger', 'chicken_burger'), I('Chicken sandwich', 'club_sandwich', { servings: 0.8 }), I('Fries', 'fries'),
    I('Chicken chow mein', 'chow_mein'), I('Chicken biryani', 'chicken_biryani'), I('Pizza (medium)', 'pizza_slice', { servings: 6 }),
    I('BBQ ribs (plate)', 'mutton_chops', { ...S, servings: 4 })], { check: true }),

  P('sohail-fast-food-g8-isb5', 'Sohail Fast Food (French Fries)', C, 'Gilani Market, G-8/1', W(10619542), [
    I('French fries (plate)', 'fries', { ...S, servings: 1.2 }), I('Masala fries', 'fries', S), I('Chicken burger', 'chicken_burger')], { check: true }),

  P('bismillah-fast-food-f8-isb5', 'Bismillah Fast Food', C, 'F-8/2', W(11665594), [
    I('Chicken fried rice topped with fries', 'egg_fried_rice', { servings: 1.5 }),
    I('Chicken chow mein topped with fries', 'chow_mein', { servings: 1.4 }), I('Fries', 'fries')], { check: true }),

  P('noors-kitchen-i8-isb5', "Noor's Kitchen", C, 'Pakeezah Market, I-8/4', W(730484), [
    I('Masala dosa', 'masala_dosa', { servings: 1.6 }), // TODO dish: masala dosa
    I('Chicken dosa', 'crepe', { servings: 1.8 }), I('Pizza dosa', 'crepe', { servings: 2 }),
    I('Vada (2)', 'medu_vada', { servings: 1.0 }), // TODO dish: medu vada
    I('Idli (2) with sambar', 'daal_masoor', { servings: 1.0 }), // TODO dish: idli sambar
    I('Soup', 'hot_sour_soup')], { check: true }),

  P('meeting-point-f10-isb5', 'Meeting Point', C, 'F-10/3 Markaz', BP('24-hours-open-restaurants-in-islamabad'), [
    I('Gol gappay (plate)', 'gol_gappay'), I('Chicken cheese roll', 'paratha_roll', S), I('Chow mein', 'chow_mein'),
    I('Fries', 'fries'), I('Pasta', 'creamy_pasta')], { check: true }),

  // ======================= Halwa puri, sweets, chai =======================
  P('lahore-restaurant-g9-isb5', 'Lahore Restaurant (G-9)', C, 'Street 55, G-9/4', BP('halwa-puri-in-islamabad'), [
    I('Halwa puri plate (2 puri, cholay, halwa)', 'halwa_puri', S), I('Extra puri', 'puri', S), I('Cholay', 'cholay', S),
    I('Lassi', 'sweet_lassi')], { check: true }),

  P('rasheed-sweets-f7-isb5', 'Rasheed Sweets', C, 'Shop 12, Block B, F-7 Markaz', BP('halwa-puri-in-islamabad'), [
    I('Halwa puri plate', 'halwa_puri', S), I('Suji halwa', 'suji_halwa', S), I('Mithai (piece)', 'mithai'),
    I('Gulab jamun', 'gulab_jamun'), I('Cake slice', 'cake_slice')], { check: true }),

  P('fresco-sweets-blue-area-isb5', 'Fresco Sweets', C, '76-E Hill View Plaza, Jinnah Ave, G-7/3 Blue Area', W(9648959), [
    I('Gulab jamun', 'gulab_jamun'), I('Chole bhature', 'cholay', { ...S, servings: 1.0 }), I('Bhatura (1)', 'puri', { ...S, servings: 1.5 }), // TODO dish: bhatura
    I('Ras malai', 'ras_malai'), I('Mithai (piece)', 'mithai'), I('Samosa', 'samosa')], { check: true }),

  P('chai-oclock-f7-isb5', "Chai O'Clock", C, 'F-7 Markaz, opposite the flower market', W(3064101), [
    I('Doodh patti chai', 'chai'), I('Karak chai', 'karak_chai'), I('Pani puri', 'gol_gappay'), I('Fries', 'fries'),
    I('Chicken burger', 'chicken_burger')], { check: true }),

  P('chikachino-f11-isb5', 'Chikachino', C, 'F-11 Markaz (24 hours)', BP('best-tea-coffee-spots-in-islamabad'), [
    I('Masala chai', 'chai'), I('Kashmiri chai', 'chai', { servings: 1.4 }), I('Chicken sandwich', 'club_sandwich', { servings: 0.8 }),
    I('Fries', 'fries'), I('Vermicelli (sweet)', 'sheer_khurma')], { check: true }),

  P('roberts-coffee-f7-isb5', "Robert's Coffee", C, 'Gol Market, F-7/3', W(10813596), [
    I('Cortado', 'flat_white', { servings: 0.6 }), I('Cappuccino', 'cappuccino'), I('Chicken panini', 'panini'),
    I('Penne pasta', 'creamy_pasta'), I('Wings', 'wings'), I('Burger', 'beef_burger')], { check: true }),

  P('coffeenotes-f11-isb5', 'CoffeeNotes', C, 'Shop 4-5, Select One Plaza, F-11 Markaz', W(2849117), [
    I('Cappuccino', 'cappuccino'), I('Latte', 'latte'), I('Iced latte', 'iced_latte'), I('Brownie', 'brownie'),
    I('Club sandwich', 'club_sandwich')], { check: true }),

  // ======================= Fuller menus for places already listed =======================
  P('khoka-khola-full-isb5', 'Khoka Khola', C, 'Beverly Centre, F-6/1 Blue Area', 'https://restaurant.khokakhola.com/wp-content/uploads/2024/10/khoka-khola-menu-Front-a3-Sep24_compressed-1.pdf', [
    I('Purana Pakistan omelet (3 eggs)', 'omelette', { servings: 1.5 }), I('Fried eggs (2)', 'anda_fry', { servings: 2 }),
    I('Heavenly halwa poori (chickpeas, alu bhujia, zafrani halwa, 2 pooris)', 'halwa_puri', S),
    I('Lahori channay', 'cholay', S), I('Qeeme ke qasam (beef qeema)', 'qeema', S), I('Alu bhujia', 'aloo_sabzi', S),
    I('Beef nihari (with naali)', 'nihari', { ...S, servings: 1.2 }), I('Wholewheat paratha', 'paratha', S), I('Puri', 'puri', S),
    I('Desi breakfast thali (2 fried eggs, qeema, channay, alu bhujia, halwa, tawa paratha)', 'halwa_puri', { ...S, servings: 1.5 }), // TODO dish: desi breakfast thali
    I('Pani puri shots (6)', 'gol_gappay'), I('Shami burger', 'anda_shami_burger'), I('Bun samosa', 'samosa', { servings: 1.5 }),
    I('Loaded fries', 'loaded_fries'), I('Vada pav', 'pav_bhaji', { servings: 0.7 }), I('Chatpatti papri chaat', 'chana_chaat', { servings: 1.4 }),
    I('Alu samosa chaat', 'samosa_chaat'), I('Hummus platter with naan', 'hummus', { servings: 1.0 }), I('Cheese naan', 'cheese_naan'),
    I('Khoka tikka (leg quarter)', 'chicken_tikka', S), I('Khoka tikka (chest quarter)', 'chicken_tikka_chest', S),
    I('Achari boti (8 pcs)', 'chicken_boti', { ...S, servings: 1.6 }), I('Chicken cheese gola kebab (4 pcs)', 'gola_kebab', { ...S, servings: 1.2 }),
    I('Gori murgh malai (8 pcs)', 'malai_boti', { ...S, servings: 1.1 }), I("Bangin' beef seekh kebab (6 pcs)", 'seekh_kebab', { ...S, servings: 5 }),
    I('Chicken seekh kabab (6 pcs)', 'seekh_kebab', { ...S, servings: 4.5 }),
    I('KK special handi, Lahori makhni (boneless, per person)', 'butter_chicken', { ...S, servings: 1.2 }),
    I('KK special karahi, chatpatta achari (on the bone, per person)', 'chicken_karahi', { ...S, servings: 1.3 }),
    I('Signature butter chicken (with basmati rice and roghni naan)', 'butter_chicken', { ...R, servings: 1.2 }),
    I('Spicy tawa chicken with tandoori roti', 'tawa_chicken', S), I('Chicken jalfrezi', 'chicken_jalfrezi', R),
    I('KK special thaali (qeema, alu bhujia, channay, daal makhni, halwa, raita, roghni naan)', 'qeema', { ...S, servings: 3.2 }), // TODO dish: desi thali
    I('Dhaba ke daal makhni', 'daal_makhani', S), I("Good ol' palak paneer", 'palak_paneer', R), I('Truck driver daal (chana)', 'daal_chana', S),
    I('Chicken dum biryani (pot, per person)', 'chicken_biryani', R),
    I('BBQ biryani (with 2 tikka boti, 2 malai boti, 2 reshmi kebab)', 'chicken_biryani', { ...S, servings: 1.8 }),
    I('Awara Kawara platter (1 person: tikka boti, handi, gulab jamun, roghni naan, biryani rice)', 'chicken_handi', { ...S, servings: 3 }), // TODO dish: desi platter
    I('Sweet lassi', 'sweet_lassi'), I('Salty lassi', 'salted_lassi'), I('Mint margarita', 'mint_lemonade'),
    I('Fresh seasonal juice', 'fresh_juice'), I('Peach iced tea', 'iced_tea'), I('Karak chaye', 'karak_chai'),
    I('Peshawari qehwa', 'kehwa'), I('Gulab jamun (2)', 'gulab_jamun', { servings: 2 }), I('Zafrani halwa', 'suji_halwa', S),
    I('Gajar ka halwa', 'gajar_halwa'), I('Roghni naan', 'roghni_naan'), I('Garlic naan', 'garlic_naan'), I('Wholewheat roti', 'roti')],
    { extends: 'isb-khoka-khola' }),

  P('kabul-restaurant-full-isb5', 'Kabul Restaurant', C, 'Plot 17, Jinnah Super, F-7 Markaz', BP('kabul-restaurant-islamabad'), [
    I('Afghani tikkah (beef, per dozen)', 'chicken_boti', { ...S, servings: 2.5 }), // TODO dish: beef tikka boti
    I('Afghani kebab (beef, per dozen)', 'seekh_kebab', { ...S, servings: 4 }), I('Mutton tikkah (per serving)', 'lamb_tikka', { ...S, servings: 0.6 }),
    I('Chicken tikkah (leg piece)', 'chicken_tikka', S), I('Chicken boti (per dozen)', 'chicken_boti', { ...S, servings: 2.4 }),
    I('Chicken roast (full)', 'chargha', { ...S, servings: 2 }), I('Qorma pulao', 'beef_pulao', R), I('Chelaw kebab', 'chelo_rice', R),
    I('Sabzi pulao', 'matar_pulao', R), I('Chicken pulao', 'chicken_pulao', R),
    I('Chicken karahi (full, serves 4)', 'chicken_karahi', { ...S, servings: 5.6 }), I('Mutton karahi (full, serves 4)', 'mutton_karahi', { ...S, servings: 5.6 }),
    I('Kebab karahi (beef)', 'seekh_kebab', { ...S, servings: 3 }), // TODO dish: seekh kebab karahi
    I('Qorma gosht (beef)', 'mutton_qorma', S), I('Kofta Afghani (beef)', 'aloo_gosht', S), // TODO dish: kofta curry
    I('Takatak gurrda / kapoora', 'takatak', S), // TODO dish: taka tak
    I('Maghaz (per serving)', 'magaz_masala', S), // TODO dish: maghaz masala
    I('Aubergine fry', 'mix_sabzi', S), I('Sabzi (spinach)', 'sarson_saag', R),
    I('Mantoo (beef dumplings)', 'dumplings', R), // TODO dish: mantu
    I('Aashak (vegetable dumplings)', 'dumplings', { ...R, servings: 0.9 }), // TODO dish: aushak
    I('Degi kebab', 'shami_kebab', { ...S, servings: 2 }), I('Chicken soup', 'yakhni', { servings: 2 }),
    I('Green tea', 'kehwa'), I('Black tea', 'chai_no_sugar'), I('Yogurt', 'dahi'), I('Salad', 'salad')], { extends: 'kabul-restaurant' }),

  P('habibi-full-isb5', 'Habibi Restaurant & BBQ', C, 'I-8 Markaz / F-8 Markaz', BP('bbq-platters-in-islamabad'), [
    I('Habibi special BBQ platter, half (serves 2: kabuli pulao, malai tikka, boti, batair, mutton ribs, seekh, chapli, fish tikka)', 'mixed_grill', { ...S, servings: 2.5 }),
    I('Habibi special mutton Shinwari karahi (half, serves 2)', 'mutton_karahi', { ...S, servings: 2.8 }),
    I('Mutton Shinwari tikka (half kg)', 'lamb_tikka', { ...S, servings: 1.8 }), I('Malai tikka', 'malai_boti', S),
    I('Chicken makhni handi (per person)', 'butter_chicken', { ...S, servings: 1.2 }), I('Taka tak', 'takatak', S), // TODO dish: taka tak
    I('Kabuli pulao (full)', 'kabuli_pulao', { ...R, servings: 1.6 }), I('Shinwari mutton dum pukht (per plate)', 'dampukht', { ...S, servings: 1.3 }),
    I('Chicken karahi makhni (half, serves 2)', 'butter_chicken', { ...S, servings: 2.6 }),
    I('Mutton karahi makhni (half, serves 2)', 'mutton_karahi', { ...S, servings: 3 }), I('Daal karahi makhni', 'daal_makhani', S),
    I('Seekh kabab karahi', 'seekh_kebab', { ...S, servings: 3 }), // TODO dish: seekh kebab karahi
    I('Chicken jalfrezi karahi', 'chicken_jalfrezi', S), I('Chicken ginger karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }),
    I('Mutton white special (per person)', 'white_karahi', { ...S, servings: 1.0 }), I('Palak paneer', 'palak_paneer', R),
    I('Mixed vegetable', 'mix_sabzi', R), I('Shahi daal mash', 'daal_mash', S)], { extends: 'isb-habibi' }),

  P('khyber-shinwari-full-isb5', 'Khyber Shinwari Restaurant & Cafe', C, 'Street 54/55, G-9/4 (Peshawar Mor)', BP('mutton-karahi-in-islamabad'), [
    I('Dastar khawan namkeen lamb qeema karahi (per person)', 'qeema', { ...S, servings: 1.4 }),
    I('Dastar khawan yakhni', 'yakhni', { servings: 1.5 }), I('Special dumba Sulemani karahi (per person)', 'mutton_karahi', { ...S, servings: 1.4 }),
    I('Mutton makhni karahi (per person)', 'mutton_karahi', { ...S, servings: 1.4 }), I('Chicken makhni karahi (per person)', 'butter_chicken', { ...S, servings: 1.3 }),
    I('Mutton makhni white handi (per person)', 'white_karahi', { ...S, servings: 1.1 }), I('Chicken boneless white handi (per person)', 'white_karahi', S),
    I('Dumba namkeen karahi (half, serves 2)', 'mutton_karahi', { ...S, servings: 3 }), I('Chicken namkeen karahi (half, serves 2)', 'chicken_karahi', { ...S, servings: 2.8 }),
    I('Special namkeen tikkah (seekh)', 'lamb_tikka', { ...S, servings: 0.5 }), I('Patta tikkah seekh', 'lamb_tikka', { ...S, servings: 0.5 }),
    I('Chicken tikkah', 'chicken_tikka', S), I('Chicken angara with pulao', 'chargha', { ...S, servings: 1.3 }),
    I('Chicken boti (seekh)', 'chicken_boti', S), I('Chicken roast (full)', 'chargha', { ...S, servings: 2 }),
    I('Mutton chops (4)', 'mutton_chops', { ...S, servings: 4 })], { extends: 'isb-khyber-shinwari-f7' }),

  P('tandoori-full-isb5', 'Tandoori Restaurant', C, 'Jasmine Plaza, G-8 Markaz; Khursheed Market, F-10/1', BP('best-chicken-karahi-in-islamabad'), [
    I('Chicken creamy handi (boneless, per person)', 'butter_chicken', { ...R, servings: 1.3 }), I('Chicken handi (boneless, per person)', 'chicken_handi', { ...R, servings: 1.2 }),
    I('Chicken Multani handi (per person)', 'chicken_handi', { ...R, servings: 1.2 }), I('Chicken Shahjahani', 'chicken_qorma', R), I('Chicken hari mirch', 'chicken_karahi', { ...S, servings: 1.2 }),
    I('Chicken Hyderabadi', 'chicken_handi', R), I('Chicken ginger', 'chicken_karahi', { ...S, servings: 1.2 }),
    I('Murgh Kashmiri', 'chicken_qorma', R), I('Tawa chicken', 'tawa_chicken', S), I('Chicken jalfrezi', 'chicken_jalfrezi', R),
    I('Murgh makhan', 'butter_chicken', R), I('Chicken steam roast (quarter)', 'roast_chicken', { servings: 0.5 }),
    I('Mutton handi (per person)', 'mutton_qorma', { ...S, servings: 1.2 }), I('Mutton brain masala', 'magaz_masala', S), // TODO dish: maghaz masala
    I('Mutton Mughlai masala', 'mutton_qorma', S), I('Mutton makhni', 'mutton_karahi', { ...S, servings: 1.2 }),
    I('Tandoori special takatak', 'takatak', S), // TODO dish: taka tak
    I('Reshmi kabab (plate)', 'reshmi_kebab', S), I('Qalmi tikka (2)', 'chicken_tikka', { ...S, servings: 2 }),
    I('Tandoori chargha (full)', 'chargha', { ...S, servings: 2 }), I('Sher Khan BBQ platter (per person)', 'mixed_grill', { ...S, servings: 0.9 }),
    I('Palak paneer', 'palak_paneer', R)], { extends: 'isb-tandoori' }),

  P('haleem-ghar-full-isb5', 'Haleem Ghar', C, 'Ginza Centre, Jinnah Ave, G-7/2 Blue Area', 'https://www.haleemghar.com.pk/', [
    I('Special tarka haleem (single)', 'haleem', S), I('Shahi haleem (double serving, brown onion tarka)', 'haleem', { ...S, servings: 2 }),
    I('Haleem plate (single)', 'haleem', R), I('Steam roast (quarter)', 'roast_chicken', { servings: 0.5 }),
    I('Chicken achari', 'chicken_karahi', S), I('Nehari (beef)', 'nihari', { ...S, servings: 1.2 }),
    I('Chicken tikka (Bihari boti recipe)', 'behari_boti', S), I('Chicken masala biryani (single)', 'chicken_biryani', R),
    I('Naan', 'naan')], { extends: 'haleem-ghar' }),

  P('syrian-shawarma-full-isb5', 'Syrian Shawarma', C, 'F-10 Markaz, behind D Watson (F-10/3)', BP('best-shawarmas-in-islamabad'), [
    I('Falafel sandwich', 'falafel_sandwich'), I('Chicken & beef shawarma', 'shawarma', { servings: 1.4 }), I('Beef shawarma', 'shawarma', { servings: 1.1 }),
    I('Beef sheesh taouk', 'shawarma', { servings: 1.1 }), I('Sarookh shawarma chicken', 'shawarma', { servings: 1.3 }),
    I('Sarookh shawarma beef', 'shawarma', { servings: 1.5 })], { extends: 'syrian-shawarma-isb2' }),

  P('des-pardes-full-isb5', 'Des Pardes', C, 'Islamabad', BP('halwa-puri-in-islamabad'), [
    I('Mutton paye', 'paye', { ...S, servings: 1.6 }), I('Anda chanay', 'cholay', { ...S, servings: 1.3 }), I('Omelette', 'omelette'),
    I('Desi paratha', 'paratha', S), I('Khoye wali lassi', 'sweet_lassi', { servings: 1.4 }),
    I('Lahori thaali (per person)', 'chicken_qorma', { ...S, servings: 2 }), // TODO dish: desi thali
    I('Tikka boti (seekh)', 'chicken_boti', S), I('Reshmi seekh (plate)', 'reshmi_kebab', S)], { extends: 'isb-des-pardes', check: true }),

  P('cheema-chattha-full-isb5', 'Cheema & Chattha', C, 'F-11/2', BP('halwa-puri-in-islamabad'), [
    I('Nalli nihari', 'nihari', { ...S, servings: 1.3 }), I('Brain masala', 'magaz_masala', S), // TODO dish: maghaz masala
    I('Channay', 'cholay', S), I('Paratha', 'paratha', S), I('Lassi', 'sweet_lassi')], { extends: 'cheema-chattha', check: true }),

  P('chattas-full-isb5', "Chatta's", C, 'Tariq Market, F-10/2', W(4093978), [
    I('Beef nihari', 'nihari', { ...S, servings: 1.2 }), I('Desi paratha', 'paratha', S), I('Channa', 'cholay', S),
    I('Omelette', 'omelette'), I('Brain masala', 'magaz_masala', S), // TODO dish: maghaz masala
    I('Thali (per person)', 'daal_makhani', { ...S, servings: 2.5 }), // TODO dish: desi thali
    I('Lassi', 'sweet_lassi')], { extends: 'chattas', check: true }),

  P('khyber-dodai-full-isb5', 'Khyber Dodai', C, 'Islamabad', BP('bbq-platters-in-islamabad'), [
    I('Lamb karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }), I('Kabuli pulao', 'kabuli_pulao', { ...R, servings: 1.2 }),
    I('Sohbat (per person)', 'dampukht', { ...S, servings: 1.5 }), // TODO dish: sobat (bread in lamb broth)
    I('Special BBQ platter for 4 (lamb chops, batair, chicken boti, malai boti, chapli)', 'mixed_grill', { ...S, servings: 4.5 }),
    I('Batair (1)', 'batair', S), I('Lamb chops (4)', 'mutton_chops', { ...S, servings: 4 })], { extends: 'isb-khyber-dodai', check: true }),

  P('bismillah-tikka-full-isb5', 'Bismillah Tikka & Chargha House', C, 'Islamabad', BP('best-chicken-karahi-in-islamabad'), [
    I('Chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }), I('Chicken butter karahi (per person)', 'butter_chicken', { ...S, servings: 1.3 }),
    I('Mutton karahi (per person)', 'mutton_karahi', { ...S, servings: 1.3 }), I('Seekh kabab (2)', 'seekh_kebab', { ...S, servings: 2 }),
    I('Naan', 'naan')], { extends: 'isb-bismillah-tikka-chargha', check: true }),

  P('bbq-tonight-full-isb5', 'Bar.B.Q. Tonight', C, 'Sohrab Plaza, Embassy Rd, G-6/3 (Blue Area)', BP('bbq-platters-in-islamabad'), [
    I('BBQ platter (half, serves 2)', 'mixed_grill', { ...S, servings: 1.5 }), I('Mutton chops (4)', 'mutton_chops', { ...S, servings: 4 }),
    I('Prawn masala', 'fish_curry', S), // TODO dish: prawn masala
    I('Puri', 'puri', S)], { extends: 'isb-bbq-tonight', check: true }),
];
