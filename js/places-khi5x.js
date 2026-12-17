// Karachi north and east (round 5): Nazimabad, North Nazimabad and Hyderi, Federal B Area (Hussainabad food street,
// Ayesha Manzil, Dastagir), Liaquatabad, Gulshan-e-Iqbal, Gulistan-e-Jauhar, Malir, Shah Faisal Colony, North Karachi,
// Bahria Town and the roads around them. Researched Dec 2026 from Dawn (the desi food guide and its reader comments,
// Epicurious reviews 2025-2026), Arab News, The News, Zameen and Graana blogs, Wikipedia (Gole Market Nazimabad),
// Wanderlog place pages (the Google reviews they quote), kfoods.com, novacircle and the snabb.pk restaurant directory
// (menus the restaurants listed there; snabb notes they are not always re-confirmed). Menu items are dishes these
// sources actually name; no place here publishes nutrition, so every item is a QK estimate from the closest dish
// model, scaled to the stated portion (a full karahi is ~1 kg of meat for 3-4 people; "serves 2-3" is scaled to that).
// Places marked `check` were weakly sourced: a directory listing whose name and tags give the dish, a reader comment,
// or reviews that name only a few dishes. Entries with `extends` add items to a place already in another file.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const SN = (path) => `https://snabb.pk/karachi/${path}`;
const DAWN_GUIDE = 'https://www.dawn.com/news/1140694';
const ARAB = 'https://www.arabnews.pk/node/2348246';
const NEWS_HUS = 'https://thenews.com.pk/amp/55503-hussainabad-karachis-other-major-spot-for-food-lovers';
const GOLE = 'https://en.wikipedia.org/wiki/Gole_Market_Nazimabad';
const K = 'Karachi';

export const KHI5X_PLACES = [
  // ---------------- Federal B Area: Hussainabad food street ----------------
  P('tayyabi-hussainabad-khi5', "Tayyabi's Restaurant", K, 'Hussainabad Food Street, Federal B Area (near Okhai Memon Masjid; since 1967)', ARAB, [
    I('Kata-kat (plate: heart, kidney, brain, mutton chops)', 'kaleji', S), I('Kata-kat (large, for 2)', 'kaleji', { ...S, servings: 2 }),
    I('Brain masala (plate)', 'magaz_masala', { ...S, servings: 0.9 }), // TODO dish: magaz
    I('Balochi tikka (barbecued, then fried, in thick gravy)', 'chicken_tikka', { ...S, servings: 1.4 }),
    I('Chicken karahi (full, ~3-4 people)', 'chicken_karahi', { ...S, servings: 4 }), I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 }),
    I('Special barbecue platter', 'mixed_grill', S), I('Gravy (salan, katori)', 'chicken_salan', S),
    I('Qeema paratha', 'anda_paratha', { ...S, servings: 1.1 }), I('Boiled egg', 'boiled_egg', {}),
    I('Naan', 'naan', R), I('Paratha', 'paratha', S)]),
  P('bolan-hussainabad-khi5', 'Bolan Restaurant', K, 'Hussainabad Food Street, Federal B Area', NEWS_HUS, [
    I('Chicken karahi on coal (full, ~3-4 people)', 'chicken_karahi', { ...S, servings: 4 }), I('Chicken karahi on coal (half)', 'chicken_karahi', { ...S, servings: 2 }),
    I('Mutton karahi on coal (full, ~3-4 people)', 'mutton_karahi', { ...S, servings: 4 }), I('Mutton karahi on coal (half)', 'mutton_karahi', { ...S, servings: 2 })],
  { extends: 'bolan-hussainabad-khi2' }),
  P('deli-malik-khi5', 'Deli Malik', K, 'R-312, Block 2, Hussainabad Food Street, Federal B Area', SN('federal-b-area/deli-malik'), [
    I('Tawa leg piece', 'tawa_chicken', { ...S, servings: 0.8 }), I('Tawa breast piece', 'tawa_chicken', { ...S, servings: 0.9 }),
    I('Tawa boneless (plate)', 'tawa_chicken', S), I('Tawa makhni leg', 'tawa_chicken', { ...S, servings: 0.95 }),
    I('Tawa cheese breast', 'tawa_chicken', { ...S, servings: 1.1 }), I('Tawa karahi (full)', 'tawa_chicken', { ...S, servings: 3 }),
    I('Tawa qeema', 'qeema', S), I('Plain nihari (plate)', 'nihari', S), I('Nalli nihari (plate)', 'nihari', { ...S, servings: 1.3 }),
    I('Maghaz nihari (plate)', 'nihari', { ...S, servings: 1.3 }), // TODO dish: magaz
    I('Special nihari (plate)', 'nihari', { ...S, servings: 1.3 }), I('Bong (nihari shank, plate)', 'nihari', { ...S, servings: 1.1 }),
    I('Peshawari chicken karahi (full)', 'chicken_karahi', { ...S, servings: 4 }), I('Peshawari mutton karahi (full)', 'mutton_karahi', { ...S, servings: 4 }),
    I('Black pepper chicken karahi (full)', 'chicken_karahi', { ...S, servings: 4 }), I('Chicken makhni karahi (full)', 'chicken_karahi', { ...S, servings: 4.4 }),
    I('Milky white chicken karahi (full)', 'white_karahi', { ...S, servings: 3.3 }), I('Milky white mutton karahi (full)', 'white_karahi', { ...S, servings: 3.5 }),
    I('Makhni mutton handi', 'mutton_qorma', { ...S, servings: 2.5 }), I('Chicken makhni handi', 'chicken_handi', { ...S, servings: 2.5 }),
    I('Brain masala', 'magaz_masala', { ...S, servings: 0.9 }), // TODO dish: magaz
    I('Beef qeema', 'qeema', S), I('Chicken leg tikka', 'chicken_tikka', S), I('Chicken breast tikka', 'chicken_tikka_chest', S),
    I('Malai leg tikka', 'chicken_tikka', { ...S, servings: 1.1 }), I('Chicken Bihari leg piece', 'chicken_tikka', S),
    I('Chicken malai boti (plate)', 'malai_boti', S), I('Chicken boti (plate, 2 seekh)', 'chicken_boti', { ...S, servings: 2 }),
    I('Reshmi kabab (plate of 4)', 'reshmi_kebab', { ...S, servings: 2 }), I('Beef Bihari boti (plate)', 'behari_boti', S),
    I('Beef gola kabab (plate of 4)', 'gola_kebab', { ...S, servings: 2 }), I('Beef fry kabab (2)', 'fry_kebab', { ...S, servings: 2 }),
    I('Beef seekh kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Special BBQ platter (with rice)', 'mixed_grill', { ...S, servings: 1.3 }),
    I('Beef Bihari roll', 'paratha_roll', S), I('Chicken malai boti roll', 'paratha_roll', S), I('Chicken shashlik', 'manchurian', { ...R, servings: 1.2 }),
    I('Chicken chow mein', 'chow_mein', R), I('Crispy chicken burger', 'zinger_burger', R), I('Crispy leg broast (quarter)', 'broast', R),
    I('Alfredo pasta', 'creamy_pasta', R), I('Puri paratha', 'paratha', { ...S, servings: 1.3 }), I('Roghni naan', 'roghni_naan', R),
    I('Gulab jamun (160 g, ~4)', 'gulab_jamun', { servings: 4 }), I('Rabri', 'rabri', {}), I('Khajoor shake', 'milkshake', { servings: 1.1 })]),
  P('zamzam-limka-khi5', "Zamzam's Limka", K, 'Hussainabad Food Street, Federal B Area', NEWS_HUS, [
    I('Limka soda (glass)', 'cola', { servings: 1.2 })], { check: true }),
  P('faisal-paan-khi5', 'Faisal Paan Shop', K, 'Hussainabad Food Street, Federal B Area', NEWS_HUS, [
    I('Sweet paan (fennel, chocolate, gulkand, saffron)', 'paan', { servings: 1.3 })], { check: true }),
  P('karachi-haleem-fb-khi5', 'Karachi Haleem', K, 'Plot 161, Block 2, Hussainabad, Federal B Area; Al-Fazal Square, Block H, North Nazimabad', SN('north-nazimabad/karachi-haleem-north-nazimabad'), [
    I('Zarda (plate)', 'zarda', R), I('Chicken pulao (single)', 'chicken_pulao', R), I('Beef shami kebab', 'shami_kebab', R),
    I('Beef nihari (one serving, from tin pack)', 'nihari', S), I('Beef paye (plate)', 'paye', { ...S, servings: 1.5 }), I('Beef qorma (one serving)', 'chicken_qorma', S), // TODO dish: beef qorma
    I('Aloo qeema (one serving)', 'qeema', { ...S, servings: 0.9 }), I('Chicken biryani (plate)', 'chicken_biryani', R),
    I('Mutton biryani (plate)', 'mutton_biryani', R), I('Chicken karahi (one serving)', 'chicken_karahi', S),
    I('Mutton karahi (one serving)', 'mutton_karahi', S), I('Murgh cholay', 'cholay', { ...S, servings: 1.2 }),
    I('Mutton paya (plate)', 'paye', { ...S, servings: 1.5 }), I('Mutton kunna (one serving)', 'mutton_qorma', S), // TODO dish: kunna
    I('Mutton haleem (bowl)', 'haleem', { ...S, servings: 1.05 }), I('Daal mash fry', 'daal_mash', S), I('Daal moong masoor', 'daal_moong', S),
    I('Mix vegetable', 'mix_sabzi', S), I('Kheer', 'kheer', {}), I('Raita', 'raita', {}), I('Garlic naan', 'garlic_naan', R),
    I('Chicken nuggets (5)', 'nuggets', { ...R, servings: 0.85 }), I('Masala fries', 'fries', R)],
  { extends: 'karachi-haleem-burns-road' }),
  P('haji-rabri-wala-khi5', 'Haji Rabri Wala', K, 'Shop 1, Hussainabad Food Street, Federal B Area (near Bank Alfalah)', SN('federal-b-area/haji-rabri-wala'), [
    I('Rabri (katori)', 'rabri', {}), I('Rabri (half kg)', 'rabri', { servings: 4.2 })], { check: true }),

  // ---------------- Federal B Area: Ayesha Manzil, Dastagir, Block 14 ----------------
  P('ambala-kabab-house-khi5', 'Ambala Kabab House', K, 'Ruqaiya Square, Block 14, Federal B Area', SN('federal-b-area/ambala-kabab-house'), [
    I('Desi deal for 2 (1 leg tikka, 1 seekh, 2 paratha, 2 chapati) — per person', 'chicken_tikka', { ...S, servings: 1.5 }),
    I('Chicken karahi (full)', 'chicken_karahi', { ...S, servings: 4 }), I('Chicken Ambala special karahi (full)', 'chicken_karahi', { ...S, servings: 4.2 }),
    I('Chicken black pepper karahi (full)', 'chicken_karahi', { ...S, servings: 4 }), I('Chicken white makhni karahi (full)', 'white_karahi', { ...S, servings: 3.5 }),
    I('Chicken handi Ambala special boneless', 'chicken_handi', { ...S, servings: 2.5 }), I('Chicken tikka leg', 'chicken_tikka', S),
    I('Chicken tikka chest', 'chicken_tikka_chest', S), I('Chicken Lebanese boti (plate)', 'chicken_boti', { ...S, servings: 2 }),
    I('Chicken chatkhara boti (plate)', 'chicken_boti', { ...S, servings: 2 }), I('Chicken malai boti (plate)', 'malai_boti', S),
    I('Chicken Turkish kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Chicken reshmi kabab (plate of 4)', 'reshmi_kebab', { ...S, servings: 2 }),
    I('Chandan kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Chicken gola kabab (plate of 4)', 'gola_kebab', { ...S, servings: 1.8 }),
    I('Beef dhaga kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Beef gola kabab (plate of 4)', 'gola_kebab', { ...S, servings: 2 }),
    I('Beef seekh kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Beef kabab fry (2)', 'fry_kebab', { ...S, servings: 2 }),
    I('Beef Bihari boti', 'behari_boti', S), I('Beef Bihari boti fry', 'behari_boti', { ...S, servings: 1.15 }), I('Beef chapli kabab', 'chapli_kebab', S),
    I('Katakat plate', 'kaleji', S), I('Katakat makhni', 'kaleji', { ...S, servings: 1.15 }), I('Chicken katakat plate', 'kaleji', { ...S, servings: 0.9 }),
    I('Magaz fry', 'magaz_masala', { ...S, servings: 0.9 }), // TODO dish: magaz
    I('Beef chapli kabab roll', 'paratha_roll', { ...S, servings: 1.1 }), I('Chicken reshmi kabab mayo roll', 'paratha_roll', { ...S, servings: 1.1 }),
    I('Chicken malai boti roll', 'paratha_roll', S), I('Beef boti roll', 'paratha_roll', S), I('Paratha', 'paratha', S), I('Chapati', 'roti', {}),
    I('Raita', 'raita', {}), I('Salad', 'salad', {})]),
  P('cafe-bhai-jaan-khi5', 'Cafe Bhai Jaan', K, '260 Shahrah-e-Jahangir Rd, Dastagir Block 7, Federal B Area', W(8659198), [
    I('Paratha', 'paratha', S), I('Aloo paratha', 'aloo_paratha', S), I('Doodh patti chai', 'chai', {})], { check: true }),

  // ---------------- Liaquatabad ----------------
  P('qadri-nalli-khi5', 'Qadri Nalli Biryani', K, 'Main Sarafa Bazar, Block 6, Liaquatabad (opposite Ghousia)', 'https://www.novacircle.com/spots/pk/karachi/qadri-nalli-biryani-liaquatabad-9882ae', [
    I('Nalli pulao (plate, with bone marrow)', 'beef_pulao', { ...S, servings: 1.1 })], { extends: 'qadri-nalli-biryani' }),

  // ---------------- Nazimabad: Gole Market and Chota Maidan ----------------
  P('special-dal-kachori-khi5', 'Special Dal Kachori Wala', K, 'Gole Market, Nazimabad (near Dr. Ziauddin Hospital)', GOLE, [
    I('Dal kachori (1)', 'kachori', S), I('Dal kachori (plate of 2, with aloo)', 'kachori', { ...S, servings: 2.3 })], { check: true }),
  P('mumtaz-nihari-khi5', 'Mumtaz Nihari', K, 'Chota Maidan food street, by Gole Market, Nazimabad', GOLE, [
    I('Nihari (plate)', 'nihari', S), I('Nalli nihari (plate)', 'nihari', { ...S, servings: 1.3 }), I('Naan', 'naan', R)], { check: true }),
  P('abdul-rasheed-qorma-khi5', 'Abdul Rasheed Qourma', K, 'Chota Maidan food street, by Gole Market, Nazimabad', GOLE, [
    I('Qorma (plate)', 'mutton_qorma', S), I('Sheermal', 'sheermal', R)], { check: true }),
  P('abi-soaleh-kheer-khi5', 'Abi Soaleh Kheer', K, 'Chota Maidan food street, by Gole Market, Nazimabad', GOLE, [
    I('Kheer (katori)', 'kheer', {}), I('Kheer (clay bowl, large)', 'kheer', { servings: 1.5 })], { check: true }),

  // ---------------- North Nazimabad and Hyderi ----------------
  P('khyber-shinwari-khi5', 'Khyber Shinwari Restaurant', K, 'Block I, near Five Star Chowrangi, North Nazimabad', W(11615021), [
    I('Dumba spin karahi (per kg, ~3-4 people)', 'mutton_karahi', { ...S, servings: 4, meat: 'more' }),
    I('Dumba spin karahi (half kg)', 'mutton_karahi', { ...S, servings: 2, meat: 'more' }),
    I('Chicken karahi (full)', 'chicken_karahi', { ...S, servings: 4 }), I('Mutton ribs (preorder, plate)', 'lamb_tikka', S),
    I('Afghani boti (plate)', 'chicken_boti', { ...S, servings: 2 }), I('Namkeen boti (plate)', 'lamb_sajji', S),
    I('Afghani pulao (plate)', 'kabuli_pulao', S), I('Mandi (plate)', 'lamb_mandi', S), I('Green tea', 'kehwa', {})]),
  P('gul-shinwari-khi5', 'Gul Shinwari Restaurant', K, 'Shop 1, Hill View Apartments, opp. Shipowner College, Block D, North Nazimabad', W(10812957), [
    I('Mutton zaitoon karahi (per kg)', 'mutton_karahi', { ...S, servings: 4 }), I('White makhan karahi (per kg)', 'white_karahi', { ...S, servings: 3.5 }),
    I('Mutton karahi (half kg)', 'mutton_karahi', { ...S, servings: 2 }), I('Beef Bihari kabab (plate)', 'behari_boti', S),
    I('Chicken malai boti (plate)', 'malai_boti', S), I('Family platter (per person)', 'mixed_grill', { ...S, servings: 0.5 }),
    I('Chapli kebab', 'chapli_kebab', S), I('Naan', 'naan', R), I('Chai', 'chai', {})]),
  P('mazaidar-haleem-nn-khi5', 'Mazaidar Haleem', K, 'SD-25, Silver Sands Tower, Block M, North Nazimabad', W(7419824), [
    I('Boneless handi', 'chicken_handi', { ...S, servings: 2.5 }), I('Cheese makhni handi', 'chicken_handi', { ...S, servings: 2.8 }),
    I('Green tikka', 'chicken_tikka', S), I('Chicken biryani (plate)', 'chicken_biryani', R), I('Lasagna', 'lasagna', R)],
  { extends: 'mazaidar-haleem-burns-road' }),
  P('meerut-nn-khi5', 'Meerut Kabab House', K, 'North Nazimabad (original at Gurumandir; branches to DHA Phase IV)', DAWN_GUIDE, [
    I('Behari kebab (plate)', 'behari_boti', S), I('Malai boti (plate)', 'malai_boti', S), I('Kebab paratha', 'paratha_roll', S),
    I('Puri', 'puri', S), I('Kheer', 'kheer', {})], { extends: 'meerut-kabab-house' }),
  P('dehli-sohail-nihari-khi5', 'Dehli Sohail Nihari', K, 'Block L, North Nazimabad', DAWN_GUIDE, [
    I('Nihari (plate)', 'nihari', S), I('Nalli nihari (plate)', 'nihari', { ...S, servings: 1.3 }), I('Naan', 'naan', R)], { check: true }),
  P('mr-chaat-hyderi-khi5', 'Mr. Chaat and Fast Food', K, 'Shop 11, Ezzi Manzil, Block E, Barkat-e-Hyderi, North Nazimabad', SN('north-nazimabad/mr-chaat-and-fast-food'), [
    I('Mixed chaat (plate)', 'chana_chaat', { servings: 1.2 }), I('Meethi pani puri (plate)', 'gol_gappay', S), I('Chana papri (plate)', 'chana_chaat', { servings: 1.1 }),
    I('Bhel puri (plate)', 'chana_chaat', { servings: 1.2 }), I('Dahi bhallay (plate)', 'dahi_bhalla', S), I('Aloo cholay (plate)', 'cholay', S),
    I('Zinger burger', 'zinger_burger', S), I('Zinger cheese burger', 'zinger_burger', { ...S, topping: true, servings: 1.1 }),
    I('Mega zinger burger', 'mighty_zinger', S), I('Chicken burger', 'chicken_burger', S), I('Beef burger (single patty)', 'beef_burger', { ...S, servings: 0.7 }),
    I('Egg and beef burger', 'anda_shami_burger', S), I('Club sandwich', 'club_sandwich', R), I('Chicken sandwich', 'grilled_sandwich', R),
    I('Leg broast (quarter)', 'broast', S), I('Masala broast (half, 4 pieces)', 'broast', { ...S, servings: 2 }), I('Broast (full, 8 pieces)', 'broast', { ...S, servings: 4 }),
    I('Twister roll', 'paratha_roll', S), I('Masala fries', 'fries', S), I('Mayo fries', 'loaded_fries', { ...S, servings: 0.8 }),
    I('Hotshots (6)', 'nuggets', S)]),
  P('quetta-chai-nn-khi5', 'Quetta Chai Karachi', K, 'Block G, North Nazimabad', SN('north-nazimabad/quetta-chai-karachi'), [
    I('Doodh patti chai', 'chai', {}), I('Paratha', 'paratha', S), I('Anda paratha', 'anda_paratha', S)], { check: true }),

  // ---------------- Gulshan-e-Iqbal ----------------
  P('al-jannat-delhi-zaiqa-khi5', 'Al Jannat Delhi Zaiqa House', K, 'Maskan food street, Block 6, Gulshan-e-Iqbal', 'https://www.dawn.com/news/1906888', [
    I('Fry kebab (2)', 'fry_kebab', { ...S, servings: 2 }), I('Gola kebab (plate of 4)', 'gola_kebab', { ...S, servings: 2 }),
    I('Seekh kebab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Malai boti (plate)', 'malai_boti', S),
    I('Beef Bihari boti (plate)', 'behari_boti', S), I('Chicken Bihari boti (plate)', 'behari_boti', { ...S, servings: 0.9 }),
    I('Chicken tikka', 'chicken_tikka', S), I('Barbecue roll (boneless BBQ in puri, regular)', 'paratha_roll', S),
    I('Barbecue roll (jumbo)', 'paratha_roll', { ...S, servings: 1.4 }), I('Mutton katakat (plate)', 'kaleji', S),
    I('Brain masala', 'magaz_masala', { ...S, servings: 0.9 }), // TODO dish: magaz
    I('Brown karahi (half)', 'chicken_karahi', { ...S, servings: 2 }), I('White karahi (half)', 'white_karahi', { ...S, servings: 1.8 }),
    I('Handi (half)', 'chicken_handi', { ...S, servings: 2 }), I('Puri', 'puri', S), I('Naan', 'naan', R), I('Chapati', 'roti', {})]),
  P('al-mustafa-nihari-khi5', 'Al-Mustafa Nihari', K, 'Rashid Minhas Rd service lane, Block 10, Gulshan-e-Iqbal', SN('gulshan-e-iqbal/al-mustafa-nihari'), [
    I('Delhi nihari (serves 1)', 'nihari', S), I('Anda chana (serves 1)', 'cholay', { ...S, servings: 1.2 }), I('Beef qeema (serves 1)', 'qeema', S),
    I('Chana (cholay)', 'cholay', S), I('Daal mash (serves 1)', 'daal_mash', S), I('Achar gosht (serves 1)', 'aloo_gosht', { ...S, servings: 1.1 }),
    I('Mixed sabzi (serves 1)', 'mix_sabzi', S), I('Tandoori naan', 'naan', R), I('Chapati', 'roti', {}), I('Taftan', 'taftan', R), I('Sheermal', 'sheermal', R)]),
  P('maska-bun-khi5', 'Maska Bun', K, 'Block 7, Gulshan-e-Iqbal (residential lanes, near Maskan Chowrangi)', 'https://www.dawn.com/news/2048952', [
    I('Maska bun', 'bun_maska', R), I('Puri with aloo or chana tarkari (2 puri)', 'puri', { ...S, servings: 2 }), I('Chana tarkari (katori)', 'cholay', S),
    I('Halwa (katori)', 'suji_halwa', S), I('Pakistani omelette (2 eggs)', 'omelette', R), I('Cheese omelette', 'omelette', { ...R, servings: 1.25 }),
    I('Anda paratha', 'anda_paratha', S), I('Beef qeema', 'qeema', S), I('Lachhay daar paratha', 'lachha_paratha', S),
    I('Laal atta paratha', 'paratha', R), I('Aloo paratha', 'aloo_paratha', S), I('Aloo cheese paratha', 'aloo_paratha', { ...S, servings: 1.2 }),
    I('Chicken paratha', 'aloo_paratha', { ...S, servings: 1.05 }), // TODO dish: chicken paratha
    I('Karak doodh patti', 'karak_chai', {}), I('Kashmiri chai', 'kashmiri_chai', R), // TODO dish: pink tea
    I('Green tea', 'kehwa', {}), I('Lemongrass tea', 'kehwa', {}), I('Beef samosa', 'keema_samosa', S), I('Chicken samosa', 'keema_samosa', S),
    I('Aloo samosa', 'samosa', S), I('Chaat (plate)', 'chana_chaat', {}), I('Chicken cheese croquettes (4)', 'nuggets', { ...S, servings: 0.8 }), // TODO dish: croquettes
    I('Beef khao suey (bowl)', 'khao_suey', R)]), // TODO dish: khow suey
  P('waheed-gulshan-khi5', 'Waheed Kabab House', K, 'FL-5/6, Block 4, Gulshan-e-Iqbal, near Maskan Chowrangi (branch of Burns Road)', DAWN_GUIDE, [
    I('Dhaga kebab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Beef boti (plate)', 'chicken_boti', { ...S, servings: 2 }), // TODO dish: beef boti
    I('Chicken tikka', 'chicken_tikka', S), I('Qorma (plate)', 'mutton_qorma', S), I('Daal', 'daal_chana', S), I('Kheer', 'kheer', {}),
    I('Paratha', 'paratha', S)], { extends: 'waheed-kabab' }),
  P('alvigha-khi5', 'Alvigha', K, 'A-295, Block 2, Gulshan-e-Iqbal (near Samdani Hospital)', SN('gulshan-e-iqbal/alvigha-gulshan-e-iqbal'), [
    I('Chicken karahi (full)', 'chicken_karahi', { ...S, servings: 4 }), I('Chicken handi (half)', 'chicken_handi', { ...S, servings: 2 }),
    I('Chicken tikka', 'chicken_tikka', S), I('Tawa fish (plate)', 'fried_fish', { ...S, servings: 1.5 })], { check: true }),
  P('jahanzaib-haleem-khi5', 'Jahanzaib Haleem', K, 'Main University Rd, Block 2, Gulshan-e-Iqbal; Abul Asar Hafeez Jalandhari Rd, Block 17, Gulistan-e-Jauhar', SN('gulshan-e-iqbal/jahanzaib-haleem-gulshan-e-iqbal'), [
    I('Haleem (plate)', 'haleem', S), I('Chicken biryani (plate)', 'chicken_biryani', S), I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 }),
    I('Naan', 'naan', R)], { check: true }),
  P('mehran-sajji-khi5', 'Mehran Sajji & Caterers', K, 'Hassan Square (opp. Expo Centre), Block 13-A, Gulshan-e-Iqbal', SN('gulshan-e-iqbal/mehran-sajji-caterers-gulshan-e-iqbal'), [
    I('Chicken sajji (quarter)', 'sajji', S), I('Chicken sajji (full)', 'sajji', { ...S, servings: 4 }), I('Chicken tikka', 'chicken_tikka', S)], { check: true }),
  P('new-lahori-charga-khi5', 'New Lahori Charga & BBQ', K, 'Farhan Tower, Main Rashid Minhas Rd, Block 10-A, Gulshan-e-Iqbal', SN('gulshan-e-iqbal/new-lahori-charga-and-bbq'), [
    I('Lahori chargha (half chicken)', 'chargha', S), I('Lahori chargha (full chicken)', 'chargha', { ...S, servings: 2 }),
    I('Chicken karahi (half)', 'chicken_karahi', { ...S, servings: 2 })], { check: true }),
  P('saltanat-khi5', 'Saltanat Restaurant', K, 'National Stadium Rd, Karsaz (between Gulshan-e-Iqbal and Gulistan-e-Jauhar)', W(8256387), [
    I('Peshawari chicken karahi (full)', 'chicken_karahi', { ...S, servings: 4 }), I('Mutton ribs (plate)', 'lamb_tikka', S),
    I('Cream mushroom chicken steak', 'grilled_chicken_meal', { ...R, servings: 1.15 })], { check: true }),

  // ---------------- Gulistan-e-Jauhar and Johar Mor ----------------
  P('balochistan-sajji-khi5', 'Balochistan Sajji', K, 'Prof Ghafoor Ahmed Rd, Block 17, Gulistan-e-Jauhar', SN('gulistan-e-johar/balochistan-sajji'), [
    I('Chicken sajji (full chicken, serves 2-3)', 'sajji', { ...S, servings: 4 }), I('Chicken mandi (serves 2-3)', 'chicken_mandi', { ...R, servings: 2.5 }),
    I('Mutton mandi (serves 2-3)', 'lamb_mandi', { ...R, servings: 2.5 }), I('Fish mandi (serves 2-3)', 'fish_machboos', { ...R, servings: 2.5 }),
    I('Chicken boneless handi (serves 2-3)', 'chicken_handi', { ...S, servings: 2.5 }), I('Chicken boneless makhni handi (serves 2-3)', 'chicken_handi', { ...S, servings: 2.8 }),
    I('Chicken boneless white handi (serves 2-3)', 'white_karahi', { ...S, servings: 2.2 }), I('Mutton boneless handi (serves 2-3)', 'mutton_qorma', { ...S, servings: 2.5 }),
    I('Chicken karahi (full)', 'chicken_karahi', { ...S, servings: 4 }), I('Chicken makhni karahi (full)', 'chicken_karahi', { ...S, servings: 4.4 }),
    I('Chicken white karahi (full)', 'white_karahi', { ...S, servings: 3.3 }), I('Mutton karahi (full)', 'mutton_karahi', { ...S, servings: 4 }),
    I('Mutton white karahi (full)', 'white_karahi', { ...S, servings: 3.5 }), I('Chicken grilled chargha (serves 2-3)', 'chargha', { ...S, servings: 2 }),
    I('Chicken tikka chest', 'chicken_tikka_chest', S), I('Chicken tikka leg', 'chicken_tikka', S), I('Chicken malai tikka (chest)', 'chicken_tikka_chest', { ...S, servings: 1.1 }),
    I('Chicken boti (serves 1, 2 seekh)', 'chicken_boti', { ...S, servings: 2 }), I('Chicken malai boti (serves 1)', 'malai_boti', S),
    I('Bihari boti (serves 1)', 'behari_boti', S), I('Seekh kabab (serves 1, 3 seekh)', 'seekh_kebab', { ...S, servings: 3 }),
    I('Reshmi kabab (plate of 4)', 'reshmi_kebab', { ...S, servings: 2 }), I('Chicken namkeen boti (serves 1)', 'chicken_boti', { ...S, servings: 2 }),
    I('BBQ platter', 'mixed_grill', S), I('Katakat (serves 1)', 'kaleji', S), I('Makhan katakat (serves 1)', 'kaleji', { ...S, servings: 1.15 }),
    I('Brain masala (serves 1)', 'magaz_masala', { ...S, servings: 0.9 }), // TODO dish: magaz
    I('Boneless rohu fish', 'fried_fish', S), I('Fish karahi', 'fish_curry', S), I('Dhotar fish (whole, fried)', 'fried_fish', { ...S, servings: 2.5 }),
    I('Chicken shashlik with rice (1-2 people)', 'manchurian', { ...R, servings: 2.7 }), I('Chicken manchurian with rice (1-2 people)', 'manchurian', { ...R, servings: 2.7 }),
    I('Chicken dry chilli with rice (1-2 people)', 'chilli_chicken', { ...R, servings: 2.4 }), I('Chicken chow mein (1-2 people)', 'chow_mein', { ...R, servings: 1.5 }),
    I('Egg fried rice (1-2 people)', 'egg_fried_rice', { ...R, servings: 1.5 }), I('Chicken jalfrezi with rice (1-2 people)', 'chicken_jalfrezi', { ...R, servings: 2.5 }),
    I('Afghani boti', 'chicken_boti', { ...S, servings: 2 }), I('Afghani pulao beef (plate)', 'kabuli_pulao', S),
    I('Chicken corn soup', 'corn_soup', R), I('Hot & sour soup', 'hot_sour_soup', R), I('Thai soup', 'tom_yum', R),
    I('Chicken zinger burger', 'zinger_burger', S), I('Jumbo zinger burger', 'zinger_burger', { ...S, servings: 1.35 }), I('Junior zinger burger', 'zinger_burger', { ...S, servings: 0.75 }),
    I('Chicken burger', 'chicken_burger', S), I('Beef burger (single patty)', 'beef_burger', { ...S, servings: 0.7 }), I('Fish burger', 'chicken_burger', S),
    I('Chicken broast leg (quarter)', 'broast', S), I('Chicken broast (full)', 'broast', { ...S, servings: 4 }), I('Club sandwich', 'club_sandwich', R),
    I('Regular fries', 'fries', S), I('Chicken paratha roll', 'paratha_roll', S), I('Kabab chapati roll', 'paratha_roll', { ...S, servings: 0.8 }),
    I('Zinger roll', 'paratha_roll', { ...S, servings: 1.2 }), I('Till naan', 'naan', R), I('Roghni naan', 'roghni_naan', R), I('Paratha', 'paratha', S),
    I('Chapati', 'roti', {}), I('Raita', 'raita', {}), I('Special tea', 'chai', {}), I('Green tea', 'kehwa', {}),
    I('Kunafa with cheese', 'kunafa', R), I('Kunafa with ice cream', 'kunafa', { ...R, servings: 1.4 })]),
  P('haji-sadaqat-pakwan-khi5', 'Haji Sadaqat Pakwan & Biryani House', K, 'Block 18, Gulistan-e-Jauhar', SN('gulistan-e-johar/haji-sadaqat-pakwan-biryani-house'), [
    I('Chicken biryani (plate)', 'chicken_biryani', S), I('Chicken pulao (plate)', 'chicken_pulao', S), I('Sada biryani (plate)', 'chicken_biryani', { ...S, meat: 'less' }),
    I('Sada pulao (plate)', 'chicken_pulao', { ...S, meat: 'less' }), I('Beef yakhni pulao (plate)', 'beef_pulao', S), I('Sheermal', 'sheermal', R),
    I('Milk naan', 'naan', R), I('Roghni kulcha', 'kulcha', { ...R, servings: 1.1 }), I('Special raita', 'raita', {}), I('Green salad (box)', 'salad', {}),
    I('Zarda (box)', 'zarda', S), I('Fruit custard (box)', 'kheer', { servings: 1.1 })]), // TODO dish: custard
  P('iqra-chaat-khi5', 'Iqra Chaat House', K, 'Johar Mor Rd service lane, Block 17, Gulistan-e-Jauhar', SN('gulistan-e-johar/iqra-chaat-house'), [
    I('Lahori gol gappay (12)', 'gol_gappay', { ...S, servings: 2 }), I('Iqra special chaat (single)', 'chana_chaat', { servings: 1.3 }),
    I('Mix chaat (plate)', 'chana_chaat', { servings: 1.2 }), I('Meethi puri (12)', 'gol_gappay', { ...S, servings: 2.1 }),
    I('Chana papdi (plate)', 'chana_chaat', { servings: 1.1 }), I('Dahi puri (12)', 'gol_gappay', { ...S, servings: 2.3 }), I('Pani puri (plate of 6)', 'gol_gappay', S)]),
  P('su-jing-khi5', 'Su Jing Chinese Restaurant', K, 'Johar Hill Rd, Block 3, Gulistan-e-Jauhar', 'https://www.dawn.com/news/1901102', [
    I('Jumbo prawn tempura with spicy mayo (6)', 'prawn_tempura', R), I('White hot and sour soup (family bowl, per bowl)', 'hot_sour_soup', R),
    I('Red hot and sour soup (bowl)', 'hot_sour_soup', R), I('Stir-fried dry beef and chillies', 'chilli_chicken', R), // TODO dish: beef chilli dry
    I('Chicken fried rice', 'egg_fried_rice', { ...R, servings: 1.05 }), I('Chicken gravy (Chinese)', 'manchurian', R)]),
  P('baithak-johar-khi5', 'Baithak Restaurant', K, 'Near Munawar Chowrangi, Block 12, Gulistan-e-Jauhar', 'https://kfoods.com/restaurant/baithak-restaurant-karachi_res1221', [
    I('Sajji (quarter)', 'sajji', S), I('Chicken karahi (full)', 'chicken_karahi', { ...S, servings: 4 }), I('Chicken handi (half)', 'chicken_handi', { ...S, servings: 2 }),
    I('BBQ chicken tikka', 'chicken_tikka', S)], { check: true }),
  P('khatri-food-spot-khi5', 'Khatri Food Spot', K, 'Gulistan-e-Jauhar (also DHA and Clifton)', 'https://www.zameen.com/blog/must-have-desi-food-items-karachi.html', [
    I('Samosa', 'samosa', S), I('Pakoray (plate)', 'pakora', S), I('Kachori', 'kachori', S)], { check: true }),
  P('larkana-sajji-khi5', 'Larkana Sajji & Restaurant', K, 'Abul Asar Hafeez Jalandhari Rd, Block 18, Gulistan-e-Jauhar', SN('gulistan-e-johar/larkana-sajji-restaurant'), [
    I('Chicken sajji (quarter)', 'sajji', S), I('Chicken sajji (full)', 'sajji', { ...S, servings: 4 }), I('Chicken tikka', 'chicken_tikka', S)], { check: true }),
  P('muhammadi-nahari-johar-khi5', 'Muhammadi Nahari House', K, 'Shop 4-5, Faraz View, Block 13, Gulistan-e-Jauhar', SN('gulistan-e-johar/muhammadi-nahari-house'), [
    I('Nihari (plate)', 'nihari', S), I('Naan', 'naan', R), I('Halwa puri (nashta plate)', 'halwa_puri', S)], { check: true }),

  // ---------------- Malir and Malir Cantt ----------------
  P('oriental-shinwari-khi5', 'Oriental Shinwari', K, 'Falcon Street, near CMH, Malir Cantonment', SN('malir/oriental-shinwari'), [
    I('Chicken charsi karahi (250 g, solo)', 'chicken_karahi', S), I('Chicken Shinwari karahi (500 g)', 'chicken_karahi', { ...S, servings: 2 }),
    I('Mutton charsi karahi (500 g)', 'mutton_karahi', { ...S, servings: 2 }), I('Mutton Shinwari karahi (250 g)', 'mutton_karahi', S),
    I('Mutton Shinwari karahi (half kg)', 'mutton_karahi', { ...S, servings: 2 }), I('Chicken white karahi (500 g)', 'white_karahi', { ...S, servings: 1.7 }),
    I('Chicken Balochi karahi (500 g)', 'chicken_karahi', { ...S, servings: 2 }), I('Boneless chicken karahi (500 g)', 'chicken_karahi', { ...S, servings: 2 }),
    I('Fry daal maash', 'daal_mash', S), I('BBQ platter (with a little rice)', 'mixed_grill', { ...S, servings: 1.15 }),
    I('Chicken malai boti (250 g)', 'malai_boti', S), I('Chicken Bihari boti (250 g, with bone)', 'behari_boti', { ...S, servings: 0.9 }),
    I('Chicken Turkish kabab (250 g)', 'seekh_kebab', { ...S, servings: 2.5 }), I('Chicken reshmi kabab (500 g)', 'reshmi_kebab', { ...S, servings: 2 }),
    I('Beef dhaga kabab (500 g)', 'seekh_kebab', { ...S, servings: 5 }), I('Beef dhaga kabab (250 g)', 'seekh_kebab', { ...S, servings: 2.5 }),
    I('Beef seekh kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Beef gola kabab (plate of 4)', 'gola_kebab', { ...S, servings: 2 }),
    I('Chandan kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Chicken namkeen boti (quarter)', 'lamb_sajji', { ...S, servings: 0.8 }),
    I('Chicken tikka leg namkeen', 'chicken_tikka', S), I('Chicken tikka Bihari leg', 'chicken_tikka', S), I('Chicken green tikka leg', 'chicken_tikka', S),
    I('Chicken malai tikka (chest)', 'chicken_tikka_chest', { ...S, servings: 1.1 }), I('Chapli kabab (250 g)', 'chapli_kebab', { ...S, servings: 1.5 }),
    I('Kabuli chicken pulao (plate)', 'kabuli_pulao', S), I('Afghani naan', 'naan', { ...R, servings: 1.2 }), I('Roghni naan', 'roghni_naan', R),
    I('Garlic naan', 'garlic_naan', R), I('Salad', 'salad', {}), I('Zinger burger', 'zinger_burger', R), I('Chipotle zinger burger', 'zinger_burger', { ...R, servings: 1.1 }),
    I('Crispy wings (5)', 'wings', { ...R, servings: 0.85 }), I('Dynamite chicken (6)', 'dynamite_shrimp', { ...R, servings: 0.9 }), I('Korean wings', 'wings', R),
    I('Alfredo pasta', 'creamy_pasta', R), I('Chicken chow mein', 'chow_mein', R), I('Chicken manchurian', 'manchurian', R),
    I('Chicken chilli dry', 'chilli_chicken', R), I('Fried rice', 'egg_fried_rice', R)]),
  P('house-of-kabab-malir-khi5', 'The House of Kabab', K, 'Plot 32, Tipu Sultan CHS, Jinnah Avenue, Malir Cantt Main Rd', SN('malir/the-house-of-kabab'), [
    I('Turkish kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Moroccan kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }),
    I('Angara kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Chandan kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }),
    I('Hunzai kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }), I('Seekh kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }),
    I('Reshmi kabab (plate of 4)', 'reshmi_kebab', { ...S, servings: 2 }), I('Beef dhaga kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 3 }),
    I('Chicken dhaga kabab (plate of 3)', 'seekh_kebab', { ...S, servings: 2.8 }), I('Rangoli boti (plate)', 'chicken_boti', { ...S, servings: 2 }),
    I('Malai boti (plate)', 'malai_boti', S), I('Chicken boti (plate, 2 seekh)', 'chicken_boti', { ...S, servings: 2 }),
    I('Creamy malai pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }), I('Chicken tikka pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }),
    I('Hot fajita pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }), I('Cheese lover pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2.1 }),
    I('Chicken chutney roll', 'paratha_roll', S), I('Chicken mayo roll', 'paratha_roll', { ...S, servings: 1.1 }), I('Kabab roll', 'paratha_roll', S),
    I('Malai boti roll', 'paratha_roll', S), I('Turkish kabab roll', 'paratha_roll', S), I('Puri paratha', 'paratha', { ...S, servings: 1.3 })]),
  P('malik-nihari-house-malir-khi5', 'Malik Nihari House', K, 'Jinnah Square Rd, Saudabad, Malir', SN('malir/malik-nihari-house'), [
    I('Nihari (plate)', 'nihari', S), I('Nalli nihari (plate)', 'nihari', { ...S, servings: 1.3 }), I('Naan', 'naan', R)], { check: true }),
  P('vip-halwa-puri-malir-khi5', 'VIP Halwa Puri Point', K, 'Gharibabad, Khokhrapar Dak Khana Rd, Malir Cantonment', SN('malir/vip-halwa-puri-point'), [
    I('Halwa puri plate (2 puri, halwa, cholay)', 'halwa_puri', S), I('Puri (extra)', 'puri', S), I('Suji halwa (katori)', 'suji_halwa', S),
    I('Cholay (katori)', 'cholay', S)], { check: true }),

  // ---------------- Shah Faisal Colony ----------------
  P('chandni-chaat-sfc-khi5', 'Chandni Chaat House', K, 'Block 2, Shah Faisal Colony 2', SN('shah-faisal-colony/chandni-chaat-house'), [
    I('Chaat (plate)', 'chana_chaat', {}), I('Gol gappay (plate of 6)', 'gol_gappay', S)], { check: true }),
  P('shah-faisal-golgappay-khi5', 'Shah Faisal Gol Gappay', K, 'Block 2, Shah Faisal Colony 2', SN('shah-faisal-colony/shah-faisal-gol-gappay'), [
    I('Gol gappay (plate of 6)', 'gol_gappay', S), I('Gol gappay (dozen)', 'gol_gappay', { ...S, servings: 2 }), I('Chaat (plate)', 'chana_chaat', {})], { check: true }),
  P('usmani-biryani-sfc-khi5', 'Usmani Food & Biryani Corner', K, 'A-61, Jamia Millia Rd, Al-Falah Society, Shah Faisal Colony', SN('shah-faisal-colony/usmani-food-biryani-corner'), [
    I('Chicken biryani (single)', 'chicken_biryani', S), I('Chicken biryani (full)', 'chicken_biryani', { ...S, servings: 1.6 }), I('Haleem (plate)', 'haleem', S)], { check: true }),
  P('lahore-data-hotel-sfc-khi5', 'Lahore Data Hotel', K, 'Near National Bank, Block 1, Shah Faisal Colony', SN('shah-faisal-colony/lahore-data-hotel'), [
    I('Nihari (plate)', 'nihari', S), I('Chicken biryani (plate)', 'chicken_biryani', S), I('Paratha', 'paratha', S), I('Chai', 'chai', {})], { check: true }),

  // ---------------- North Karachi and Nagan Chowrangi ----------------
  P('fayyaz-sheermal-nk-khi5', 'Fayyaz Sheermal, Nehari & Pakwan', K, 'Iqbal Plaza, Sector 11-C/1, North Karachi', SN('north-karachi/fayyaz-sheermal-nehari-pakwan'), [
    I('Sheermal', 'sheermal', R), I('Nihari (plate)', 'nihari', S), I('Chicken biryani (plate)', 'chicken_biryani', S)], { check: true }),
  P('labaik-nihari-biryani-nk-khi5', 'Labaik Nehari and Biryani House', K, 'Khawaja Ajmeer Nagri, North Karachi', SN('north-karachi/labaik-nehari-and-biryani-house'), [
    I('Nihari (plate)', 'nihari', S), I('Chicken biryani (plate)', 'chicken_biryani', S), I('Naan', 'naan', R)], { check: true }),
  P('shafiq-baba-khatri-biryani-khi5', 'Shafiq Baba Khatri Biryani', K, 'Noorani Eid Gah Rd, Sector 11-D, North Karachi', SN('north-karachi/shafiq-baba-khatri-biryani'), [
    I('Chicken biryani (single)', 'chicken_biryani', S), I('Chicken biryani (full)', 'chicken_biryani', { ...S, servings: 1.6 }), I('Raita', 'raita', {})], { check: true }),
  P('haji-asghar-rabri-khi5', 'Haji Asghar Rabri', K, 'Iqbal Plaza, near Nagan Chowrangi, North Karachi', SN('north-karachi/haji-asghar-rabri'), [
    I('Rabri (katori)', 'rabri', {}), I('Rabri (half kg)', 'rabri', { servings: 4.2 })], { check: true }),

  // ---------------- Bahria Town Karachi ----------------
  P('chotu-chaiwala-bahria-khi5', 'Chotu Chaiwala', K, 'Carnival Area, Bahria Town Karachi', SN('bahria-town/chotu-chaiwala-bahria-town'), [
    I('Doodh patti chai', 'chai', {}), I('Paratha', 'paratha', S), I('Milkshake', 'milkshake', {})], { check: true }),

  // ---------------- Mauripur Road (west of SITE) ----------------
  P('shinwari-green-khi5', 'Shinwari Green Restaurant', K, 'Plot 9-C, Mauripur Rd, Old Truck Stand (near TCF school), Mauripur', W(10812947), [
    I('Rosh (mutton, portion)', 'mutton_rosh', S), I('Bhatta tikka (plate)', 'lamb_tikka', S), I('Mutton karahi (per kg)', 'mutton_karahi', { ...S, servings: 4 }),
    I('Mutton karahi (half kg)', 'mutton_karahi', { ...S, servings: 2 }), I('Afghani pulao (plate)', 'kabuli_pulao', S),
    I('Mutton chops (4)', 'mutton_chops', { ...S, servings: 4 }), I('Green tea', 'kehwa', {})], { check: true }),
];
