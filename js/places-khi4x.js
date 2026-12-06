// Karachi south and central (round 4): Clifton (Boat Basin, Do Darya), DHA, Zamzama, Bukhari, Khadda Market, Burns Road,
// Saddar, Kharadar, Pakistan Chowk, Bahadurabad / Dhoraji, Tariq Road / PECHS / SMCHS, Shahrah-e-Faisal and Karsaz.
// Researched Dec 2026. Full menus come from the restaurants' own public ordering sites (product names in their public
// sitemaps / store pages: Tandoori Hut, Zameer Ansari, Al Rehman Biryani, Mazaidar Haleem, Karachi Haleem, Hanifia,
// Red Apple, Sindh Sweets, Rehmat-e-Shereen, Dilpasand, Dacca Sweets, Hobnob, Delizia, Peshawari Ice Cream, Iceberg)
// and Lal Qila's published Karachi buffet menu. Smaller places come from Dawn (Images / ultimate desi guide), Express
// Tribune, ProPakistani, Brandsynario, Zameen and Wanderlog (the source for each place is in `url`). None of these
// places publish nutrition, so every item is a QK estimate from the closest dish model; `// TODO dish:` marks items
// whose dish model is only a stand-in. Entries with `extends` add items to a place already in the database (same name
// and city). Places marked `check` are weakly sourced (one article, few named dishes, or vendor stalls).
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const O = (kcal, protein, carbs, fat, source, url) => ({ kcal, protein, carbs, fat, source, url }); // eslint-disable-line no-unused-vars
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const K = 'Karachi';
const s = (n, base = S) => ({ ...base, servings: n });

export const KHI4X_PLACES = [
  // ======================= Burns Road / Saddar / Aram Bagh =======================
  P('mazaidar-haleem-khi4', 'Mazaidar Haleem', K, 'Nizam Mansion, Main Burns Road corner, Shahrah-e-Liaquat', 'https://mazaidarhaleem.com', [
    I('Chicken haleem (plate)', 'haleem', S), I('Mutton haleem (plate)', 'haleem', s(1.05)),
    I('Beef nihari (plate)', 'nihari', S), I('Chicken nihari (plate)', 'nihari', s(0.9)), I('Mutton nihari (plate)', 'nihari', s(1.05)),
    I('Mutton paya (plate)', 'paye', s(1.3)), I('Mutton kunna (plate)', 'mutton_qorma', s(1.2)), // TODO dish: kunna
    I('Beef qorma (plate)', 'mutton_qorma', S), I('Chicken qorma (plate)', 'chicken_qorma', S), I('Pasanday (plate)', 'mutton_qorma', s(1.1)),
    I('Aloo qeema (plate)', 'qeema', S), I('Beef kofta (plate)', 'mutton_qorma', S), I('Mutton achar gosht (plate)', 'mutton_karahi', s(0.9)),
    I('Chicken karahi (per person)', 'chicken_karahi', S), I('Mutton karahi (per person)', 'mutton_karahi', S),
    I('Chicken boneless handi (per person)', 'chicken_handi', S), I('Murgh cholay (plate)', 'cholay', s(1.2)),
    I('Kadhi pakora (plate)', 'kadhi_pakora', S), I('Mash daal (plate)', 'daal_mash', S), I('Mixed sabzi (plate)', 'mix_sabzi', S),
    I('Chicken biryani (single)', 'chicken_biryani', S), I('Beef biryani (single)', 'mutton_biryani', S), I('Mutton biryani (single)', 'mutton_biryani', S),
    I('Beef pulao (single)', 'beef_pulao', S), I('Zeera rice', 'zeera_rice', S),
    I('Seekh kabab (seekh)', 'seekh_kebab', S), I('Shami kabab (1)', 'shami_kebab', S), I('Gola kabab (plate)', 'gola_kebab', S),
    I('Chicken tikka (leg piece)', 'chicken_tikka', S), I('Malai boti (plate)', 'malai_boti', S), I('Beef Bihari boti (plate)', 'behari_boti', S),
    I('Chicken reshmi kabab (plate)', 'reshmi_kebab', S), I('Grill chargha (half chicken)', 'chargha', S),
    I('BBQ mutton ribs (half)', 'mutton_chops', s(3)), I('BBQ platter (half)', 'mixed_grill', S),
    I('Chicken roll', 'paratha_roll', S), I('Beef roll', 'paratha_roll', s(1.05)),
    I('Tandoori roti (160 g, milky)', 'tandoori_roti', s(1.3, R)), I('Sheermal', 'sheermal', R), I('Taftan', 'taftan', R), I('Paratha', 'paratha', S), I('Chapati', 'chapati_thin', R),
    I('Zinger burger', 'zinger_burger'), I('Plain broast (quarter)', 'broast'), I('Fries', 'fries'),
    I('Kheer', 'kheer'), I('Rabri', 'rabri'),
  ], { extends: 'mazaidar-haleem-burns-road' }),

  P('karachi-haleem-khi4', 'Karachi Haleem', K, 'Burns Road (also Garden East, North Nazimabad, DHA)', 'https://karachihaleem.pk', [
    I('Mutton haleem (plate)', 'haleem', s(1.05)), I('Beef nihari (plate)', 'nihari', S), I('Chicken nihari (plate)', 'nihari', s(0.9)),
    I('Beef paye (plate)', 'paye', s(1.3)), I('Mutton paya (plate)', 'paye', s(1.3)), I('Mutton kunnah (plate)', 'mutton_qorma', s(1.2)), // TODO dish: kunna
    I('Chicken qorma (plate)', 'chicken_qorma', S), I('Mutton qorma (plate)', 'mutton_qorma', S), I('Beef qorma (plate)', 'mutton_qorma', S),
    I('Beef kofta (plate)', 'mutton_qorma', S), I('Aloo qeema (plate)', 'qeema', S), I('Achar gosht (plate)', 'mutton_karahi', s(0.9)),
    I('Daal mash fry (plate)', 'daal_mash', S), I('Daal moong masoor (plate)', 'daal_masoor', S), I('Mix vegetable (plate)', 'mix_sabzi', S),
    I('Cholay (plate)', 'cholay', S), I('Daal chawal (plate)', 'daal_masoor', s(1)), I('Plain rice with daal chawal', 'plain_rice', s(1.5, R)),
    I('Chicken biryani (single)', 'chicken_biryani', S), I('Beef biryani (single)', 'mutton_biryani', S), I('Mutton biryani (single)', 'mutton_biryani', S),
    I('Tikka biryani (single)', 'chicken_biryani', s(1.15)), I('Chicken pulao (single)', 'chicken_pulao', S),
    I('Brown chicken karahi (per person)', 'chicken_karahi', S), I('White chicken karahi (per person)', 'white_karahi', S),
    I('Peshawari chicken karahi (per person)', 'chicken_karahi', S), I('Brown mutton karahi (per person)', 'mutton_karahi', S),
    I('Creamy chicken cheese handi (per person)', 'chicken_handi', s(1.3)), I('Red chicken makhni handi (per person)', 'butter_chicken', S),
    I('Chicken boneless handi (per person)', 'chicken_handi', S),
    I('Fry kabab (plate of 2)', 'fry_kebab', s(2)), I('Beef gola kabab (plate)', 'gola_kebab', S), I('Beef Bihari boti (plate)', 'behari_boti', S),
    I('Chicken malai boti (plate)', 'malai_boti', S), I('Chicken tikka (leg piece)', 'chicken_tikka', S), I('Chicken reshmi kabab (plate)', 'reshmi_kebab', S),
    I('Beef shami kabab (1)', 'shami_kebab', S), I('Chicken chargha (half)', 'chargha', S),
    I('Beef Bihari chutney roll', 'paratha_roll', s(1.1)), I('Chicken malai boti roll', 'paratha_roll', S), I('Zinger roll', 'paratha_roll', s(1.1)),
    I('Puri paratha', 'puri', s(1.5)), I('Garlic naan', 'garlic_naan', R), I('Chapati', 'chapati_thin', R),
    I('Chicken corn soup', 'corn_soup', R), I('Hot and sour soup', 'hot_sour_soup', R), I('Chicken chowmein', 'chow_mein'),
    I('Chicken broast (quarter)', 'broast'), I('Fish and chips', 'fish_and_chips'), I('Classic gyro', 'shawarma'),
    I('Kheer', 'kheer'), I('Elaichi chai', 'chai'), I('Kashmiri tea', 'chai', { servings: 1.3 }),
  ], { extends: 'karachi-haleem-burns-road' }),

  P('waheed-kabab-khi4', 'Waheed Kabab House', K, 'Burns Road', 'https://www.dawn.com/news/1140694/the-ultimate-guide-to-the-best-desi-food-in-karachi', [
    I('Dhaga kabab (plate)', 'gola_kebab', S), I('Seekh kabab (seekh)', 'seekh_kebab', S), I('Beef boti (plate)', 'behari_boti', s(0.9)),
    I('Chicken tikka (leg piece)', 'chicken_tikka', S), I('Qorma (plate)', 'mutton_qorma', S), I('Daal (plate)', 'daal_mash', S),
    I('Kheer (bowl)', 'kheer'), I('Mutton chops (piece)', 'mutton_chops', S), I('Karahi (per person)', 'chicken_karahi', S), I('Naan', 'naan', R),
  ], { extends: 'waheed-kabab' }),

  P('delhi-rabri-khi4', 'Delhi Rabri House', K, 'Burns Road', 'https://tribune.com.pk/article/20813/karachi-burns-road-the-holy-grail-for-foodies', [
    I('Kulfi', 'kulfi'), I('Ice cream (cup)', 'ice_cream'), I('Falooda', 'falooda'), I('Sweet milk (glass)', 'milk_glass', { servings: 1.4 }),
  ], { extends: 'delhi-rabri' }),

  P('fresco-khi4', 'Fresco Sweets', K, 'Shahrah-e-Liaquat, Aram Bagh (Burns Road)', 'https://www.zameen.com/blog/best-halwa-puri-karachi.html', [
    I('Halwa puri platter (2 puri, halwa, bhujia, cholay)', 'halwa_puri', S), I('Extra puri', 'puri', S), I('Kachori (1)', 'kachori', S),
    I('Samosa (1)', 'samosa', S), I('Dahi phulki (plate)', 'dahi_bhalla', S),
  ], { extends: 'fresco' }),

  P('babu-bhai-khi4', 'Babu Bhai Bun Kabab', K, 'Burns Road', 'https://propakistani.pk/lens/food-tales-from-revamped-burns-road-10-things-you-cannot-miss-photos-videos/', [
    I('Channay ki daal bun kabab (small, 1)', 'bun_kebab', s(0.75)), I('Channay ki daal bun kabab (4 small buns)', 'bun_kebab', s(3)),
  ], { extends: 'babu-bhai' }),

  P('cafe-lazeez-khi4', 'Cafe Lazeez', K, 'Burns Road', 'https://propakistani.pk/lens/food-tales-from-revamped-burns-road-10-things-you-cannot-miss-photos-videos/', [
    I('Mutton katakat (plate)', 'takatak', S), I('Chicken katakat (plate)', 'takatak', s(0.9)), // TODO dish: takatak
    I('Chapati', 'chapati_thin', R),
  ], { extends: 'cafe-lazeez' }),

  P('babu-special-fish-khi4', 'Babu Special Fried Fish', K, 'Burns Road', 'https://propakistani.pk/lens/food-tales-from-revamped-burns-road-10-things-you-cannot-miss-photos-videos/', [
    I('Masala fried fish (pao, 250 g)', 'fried_fish', s(1.9)), I('Masala fried fish (half pao)', 'fried_fish', s(0.95)),
  ], { check: true }),
  P('lal-jalebi-corner-khi4', 'Lal Jalebi Corner', K, 'Burns Road', 'https://propakistani.pk/lens/food-tales-from-revamped-burns-road-10-things-you-cannot-miss-photos-videos/', [
    I('Daal kachori with aloo tarkari (plate of 2)', 'kachori', s(2)), I('Aloo tarkari (side)', 'aloo_sabzi', S), I('Jalebi (100 g)', 'jalebi', S),
  ], { check: true }),
  P('dil-shaad-kulfi-khi4', 'Dil Shaad', K, 'Burns Road', 'https://propakistani.pk/lens/food-tales-from-revamped-burns-road-10-things-you-cannot-miss-photos-videos/', [
    I('Matka kulfi', 'kulfi', { servings: 1.5 }),
  ], { check: true }),
  P('khatay-meethay-khi4', 'Khatay Meethay Theekay', K, 'Burns Road (from Prince Road)', 'https://propakistani.pk/lens/food-tales-from-revamped-burns-road-10-things-you-cannot-miss-photos-videos/', [
    I('Pani puri / gol gappay (plate)', 'gol_gappay', S),
  ], { check: true }),
  P('spicy-khan-khi4', 'Spicy Khan', K, 'Burns Road, Saddar', 'https://www.dawn.com/news/1964667', [
    I('Puri (1, fried hot)', 'puri', S), I('Halwa puri plate', 'halwa_puri', S),
  ], { check: true }),
  P('noon-sey-nihari-khi4', 'Noon Sey Nihari', K, 'Burns Road', 'https://www.brandsynario.com/lifestyle/burns-road-karachis-ultimate-iftar-destination-in-2026/', [
    I('Beef nihari (plate)', 'nihari', S), I('Naan', 'naan', R),
  ], { check: true }),
  P('al-sajjad-sajji-khi4', 'Al-Sajjad Sajji', K, 'Burns Road', 'https://tribune.com.pk/article/20813/karachi-burns-road-the-holy-grail-for-foodies', [
    I('Chicken sajji (quarter)', 'sajji', S), I('Chicken sajji (half)', 'sajji', s(2)), I('Naan', 'naan', R),
  ], { check: true }),
  P('punjab-lassi-house-khi4', 'Punjab Lassi House', K, 'Burns Road', 'https://tribune.com.pk/article/20813/karachi-burns-road-the-holy-grail-for-foodies', [
    I('Sweet lassi (glass)', 'sweet_lassi'), I('Salted lassi (glass)', 'salted_lassi'),
  ], { check: true }),
  P('saddar-milk-shop-khi4', 'Saddar Milk Shop', K, 'Saddar (near Burns Road)', 'https://www.thefridaytimes.com/19-Jul-2025/karachi-s-burns-road-preserves-partition-era-flavours-in-every-bite', [
    I('Doodh patti chai', 'chai'), I('Lassi (glass)', 'sweet_lassi'),
  ], { check: true }),
  P('chullu-kabab-sistani-khi4', 'Chullu Kabab Sistani', K, 'Dr Daud Pota Road, Karachi Cantonment (Saddar)', 'https://www.zameen.com/blog/10-desi-restaurants-karachi.html', [
    I('Chullu beef kabab (2 skewers)', 'koobideh_kebab', s(2, R)), I('Saffron rice with butter and grilled tomato', 'chelo_rice', R),
  ], { check: true }),
  P('jummah-biryani-khi4', 'Jummah Biryani', K, 'Bambino Cinema, Saddar Mobile Market (Fridays after prayers)', 'https://blogpakistan.pk/best-biryani-in-karachi/', [
    I('Beef biryani (single)', 'mutton_biryani', S), I('Beef biryani (double)', 'mutton_biryani', s(2)),
  ], { check: true }),
  P('jans-broast-khi4', 'Jans Broast', K, 'Saddar', 'https://images.dawn.com/news/1175767/10-must-have-food-items-in-karachi-according-to-a-die-hard-karachiite', [
    I('Chicken broast (quarter)', 'broast'), I('Fries', 'fries'),
  ], { check: true }),

  // ======================= Kharadar / Pakistan Chowk / old city =======================
  P('al-rehman-biryani-khi4', 'Al-Rehman Biryani', K, 'Hajra Manzil, GK-7/73 Nakhuda Street, Kharadar', 'https://alrehmanbiryani.pk', [
    I('Chicken biryani (double)', 'chicken_biryani', s(2)), I('Aloo biryani (single)', 'chicken_biryani', s(0.85)), I('Aloo biryani (double)', 'chicken_biryani', s(1.7)),
    I('Beef biryani (single)', 'mutton_biryani', S), I('Beef biryani (double)', 'mutton_biryani', s(2)), I('Prawn biryani (single)', 'chicken_biryani', S),
    I('Chicken pulao (single)', 'chicken_pulao', S), I('Chicken pulao (double)', 'chicken_pulao', s(2)),
    I('Beef pulao (single)', 'beef_pulao', S), I('Beef pulao (double)', 'beef_pulao', s(2)),
    I('Raita', 'raita'), I('Salad', 'salad'), I('Zarda (sweet rice)', 'zarda'), I('Special zarda', 'zarda', { servings: 1.2 }), I('Kheer', 'kheer'),
  ], { extends: 'al-rehman-biryani' }),

  P('bohra-food-street-khi4', 'Bohra Food Street', K, 'Pakistan Chowk, Jai Ram Street, Seari Quarters', W(10211953), [
    I('Kaleji burger', 'anda_shami_burger', S), // TODO dish: kaleji burger
    I('Malpua with rabri', 'jalebi', S), // TODO dish: malpua
    I('Matka pizza fries', 'loaded_fries'), I('Bun kabab', 'bun_kebab', S), I('Haleem (plate)', 'haleem', S), I('Nihari (plate)', 'nihari', S),
    I('Fried fish (portion)', 'fried_fish', S), I('Rabri', 'rabri'), I('Lassi (glass)', 'sweet_lassi'), I('Corn dog', 'hot_dog'),
    I('Khausey (plate)', 'khao_suey', s(1, R)), // TODO dish: khausay
    I('Aloo kachori (1)', 'kachori', S), I('Sweet samosa (1)', 'samosa', s(0.8)),
  ], { check: true }),

  // ======================= Bahadurabad / Dhoraji / Tariq Road / PECHS / SMCHS =======================
  P('zameer-ansari-khi4', 'Zameer Ansari Kabab Center', K, 'Alamgir Road, Bahadur Yar Jang CHS (Bahadurabad)', 'https://zameeransari.com.pk', [
    I('Chicken Bihari kabab boti (plate)', 'behari_boti', s(0.9)), I('Chicken boti (plate)', 'chicken_boti', s(2.5)), I('Chicken garlic boti (plate)', 'chicken_boti', s(2.5)),
    I('Chicken dhaga kabab (plate)', 'gola_kebab', s(0.9)), I('Chicken resham kabab (plate)', 'reshmi_kebab', S), I('Chicken gola kabab (plate)', 'gola_kebab', s(0.9)),
    I('Chicken green kabab (plate)', 'reshmi_kebab', S), I('Beef Bihari boti (plate)', 'behari_boti', S), I('Beef Behari kabab (plate)', 'behari_boti', S),
    I('Beef dhaga kabab (plate)', 'gola_kebab', S), I('Beef fry kabab (plate of 2)', 'fry_kebab', s(2)), I('Beef gola kabab (plate)', 'gola_kebab', S),
    I('Mutton dhaga kabab (plate)', 'gola_kebab', s(1.05)), I('Mutton fry kabab (plate of 2)', 'fry_kebab', s(2.1)), I('Chicken fry kabab (plate of 2)', 'fry_kebab', s(1.8)),
    I('Red tikka (leg piece)', 'chicken_tikka', S), I('Green tikka (leg piece)', 'chicken_tikka', S), I('Malai tikka (piece)', 'chicken_tikka', s(1.1)),
    I('Chicken Behari red (plate)', 'behari_boti', s(0.9)), I('Chicken lollipop (plate)', 'wings'), I('Shahi chatak boti (plate)', 'malai_boti', S),
    I('Special malai boti (plate)', 'malai_boti', s(1.05)), I('Noratan kabab (plate)', 'gola_kebab', S), I('Chandan kabab (plate)', 'reshmi_kebab', S),
    I('Cheese boti (plate)', 'malai_boti', s(1.15)), I('Chicken chops (plate)', 'chicken_tikka', s(1.5)), I('Chicken Lebanese boti (plate)', 'chicken_boti', s(2.5)),
    I('Chicken stick shashlik', 'shish_tawook', R), I('Chicken Lahori (plate)', 'chicken_karahi', S),
    I('Red karahi (half, ~2 people)', 'chicken_karahi', s(2)), I('Green karahi (half, ~2 people)', 'chicken_karahi', s(2)),
    I('Peshawari karahi (half, ~2 people)', 'chicken_karahi', s(2)), I('White karahi (half, ~2 people)', 'white_karahi', s(2)),
    I('Brown karahi (half, ~2 people)', 'chicken_karahi', s(2)), I('Shahi karahi (half, ~2 people)', 'white_karahi', s(2)),
    I('Red karahi (full, ~4 people)', 'chicken_karahi', s(4)),
    I('Surmai (portion)', 'grilled_fish', R), I('Red snapper green chilli (portion)', 'grilled_fish', R), I('Grilled prawn (8 pcs)', 'grilled_fish', s(0.8, R)),
    I('Beef boti roll', 'paratha_roll', S), I('Chicken dhaga roll', 'paratha_roll', S), I('Beef dhaga roll', 'paratha_roll', s(1.05)),
    I('Mutton dhaga roll', 'paratha_roll', s(1.1)), I('Chicken reshmi roll', 'paratha_roll', S), I('Chicken malai boti roll', 'paratha_roll', S),
    I('Chicken qeema naan', 'cheese_naan', R), I('Beef qeema naan', 'cheese_naan', s(1.05, R)), I('Mutton qeema naan', 'cheese_naan', s(1.1, R)), // TODO dish: qeema naan
    I('Cheese naan', 'cheese_naan', R), I('Fry paratha', 'paratha', S), I('Tawa paratha', 'paratha', R), I('Tandoori naan', 'naan', R),
    I('Kulcha', 'kulcha', R), I('Garlic naan', 'garlic_naan', R), I('Roghni naan', 'roghni_naan', R), I('Taftan', 'taftan', R),
    I('Sheermal', 'sheermal', R), I('Milky naan', 'naan', s(1.1, R)), I('Chapati', 'chapati_thin', R),
    I('Halwa (portion)', 'suji_halwa', S), I('Raita', 'raita'), I('Kulfi', 'kulfi'),
  ], { extends: 'zameer-ansari-kabab' }),

  P('ghaffar-kabab-khi4', 'Ghaffar Kabab House', K, 'Riaz Masjid, Dehli Saudagar Road 4, Delhi Mercantile Society (off Tariq Road); Port Grand', 'https://www.zameen.com/blog/top-bbq-restaurants-karachi.html', [
    I('Gola kabab (plate)', 'gola_kebab', S), I('Chicken Turkish kabab (plate)', 'koobideh_kebab', s(2)), I('Fry beef dhaga kabab (plate)', 'gola_kebab', s(1.1)),
    I('Chicken malai boti (plate)', 'malai_boti', S), I('Behari chicken (plate)', 'behari_boti', s(0.9)), I('Bun kabab', 'bun_kebab', S),
    I('Paratha roll', 'paratha_roll', S), I('Chicken tikka (leg piece)', 'chicken_tikka', S), I('Suji ka halwa', 'suji_halwa', S),
  ], { extends: 'ghaffar-kabab' }),

  P('special-memoni-khausay-khi4', 'Special Memoni Curry Khausay', K, 'Dhoraji, near Rangoonwala Hall', 'https://www.zameen.com/blog/10-desi-restaurants-karachi.html', [
    I('Khausay (small)', 'khao_suey', s(0.5, R)), I('Khausay (half)', 'khao_suey', s(0.75, R)), I('Khausay (full plate)', 'khao_suey', s(1.2, R)), // TODO dish: khausay
  ], { check: true }),

  P('quetta-alamgir-khi4', 'Quetta Alamgir Hotel', K, 'Alamgir Road, Bahadurabad', 'https://www.zameen.com/blog/10-desi-restaurants-karachi.html', [
    I('Lachhay dar paratha', 'lachha_paratha', S), I('Paratha with omelette', 'anda_paratha', S), I('Paratha with cream (malai)', 'paratha', s(1.4)),
    I('Paratha with cholay', 'paratha', s(1)), I('Cholay (side)', 'cholay', S), I('Karak doodh patti', 'karak_chai'),
  ], { extends: 'quetta-alamgir-hotel' }),

  P('rehmat-e-shereen-khi4', 'Rehmat-e-Shereen', K, 'Tariq Road, PECHS (and branches)', 'https://rehmateshereen.com', [
    I('Besan laddu (piece)', 'laddu'), I('Moti choor laddu (piece)', 'laddu'), I('Khoya laddu (piece)', 'laddu', { servings: 1.1 }),
    I('Gulab jaman (piece)', 'gulab_jamun'), I('Black jaman (piece)', 'gulab_jamun', { servings: 1.1 }), I('Dhaka chum chum (piece)', 'mithai'),
    I('Malai chum chum (piece)', 'mithai', { servings: 1.2 }), I('Qalaqand (piece)', 'mithai'), I('Barfi (piece)', 'mithai'),
    I('Kaju katli (piece)', 'mithai', { servings: 0.6 }), I('Balushahi (piece)', 'mithai', { servings: 1.4 }), I('Lacha pateesa (piece)', 'sohan_halwa', { servings: 0.6 }),
    I('Habshi halwa (50 g)', 'sohan_halwa', { servings: 0.9 }), I('Karachi halwa (50 g)', 'mithai', { servings: 1.2 }), I('Gajar halwa (katori)', 'gajar_halwa'),
    I('Kheer (cup)', 'kheer'), I('Kulfi falooda', 'falooda'), I('Arabic baklava (piece)', 'mithai', { servings: 0.9 }),
    I('Almond nan khatai (piece)', 'nankhatai'), I('Bakar khani', 'bakarkhani'),
    I('Black forest pastry', 'pastry'), I('Chocolate fudge pastry', 'pastry', { servings: 1.1 }), I('Brownie', 'brownie'),
    I('Butter croissant', 'croissant'), I('Chocolate swiss roll (slice)', 'cake_slice', { servings: 0.7 }), I('Donut', 'donut'),
  ], { extends: 'rehmat-e-shereen' }),

  P('karachi-silver-spoon-khi4', 'Karachi Silver Spoon', K, 'off main Tariq Road', 'https://images.dawn.com/news/1175767/10-must-have-food-items-in-karachi-according-to-a-die-hard-karachiite', [
    I('Chicken chutney roll', 'paratha_roll', S), I('Beef boti roll', 'paratha_roll', s(1.05)),
  ], { check: true }),

  P('royal-ice-spice-khi4', 'Royal Ice & Spice', K, 'Main Sindhi Muslim roundabout (SMCHS food street)', 'https://www.zameen.com/blog/most-popular-juice-bars-karachi.html', [
    I('Seasonal fresh juice (glass)', 'fresh_juice'), I('Smoothie', 'smoothie'), I('Milkshake', 'milkshake'),
  ], { check: true }),
  P('hyders-juice-khi4', "Hyder's Juice Corner", K, 'Sindhi Muslim food street, next to Royal Ice & Spice (SMCHS)', 'https://www.zameen.com/blog/most-popular-juice-bars-karachi.html', [
    I('Seasonal fresh juice (glass)', 'fresh_juice'), I('Smoothie', 'smoothie'), I('Milkshake', 'milkshake'),
  ], { check: true }),

  // ======================= Shahrah-e-Faisal / Karsaz =======================
  P('lal-qila-khi4', 'Lal Qila', K, '10/A MACHS, Main Shahrah-e-Faisal', 'https://lalqila.com/karachi/dinner-menu/', [
    I('Buffet: batair yakhni (cup)', 'yakhni', R), I('Buffet: cream mushroom soup', 'cream_soup', R), I('Buffet: fattoush', 'fattoush', R),
    I('Buffet: chana chaat', 'chana_chaat', R), I('Buffet: Beiruti hummus', 'hummus', s(0.5, R)), I('Buffet: mutabbal', 'mutabbal', s(0.5, R)),
    I('Buffet: fish tikka', 'grilled_fish', s(0.6, R)), I('Buffet: tempura prawn', 'prawn_tempura', s(0.6, R)), I('Buffet: chicken Bihari tikka', 'behari_boti', s(0.5)),
    I('Buffet: beef Bihari kabab', 'behari_boti', s(0.5)), I('Buffet: beef gola kabab', 'gola_kebab', s(0.5)), I('Buffet: chapli kabab (1)', 'chapli_kebab', S),
    I('Buffet: Peking chowmein', 'chow_mein', s(0.6)), I('Buffet: dragon chicken', 'chilli_chicken', s(0.6)), I('Buffet: dry chilli beef', 'chilli_chicken', s(0.6)),
    I('Buffet: fried rice', 'egg_fried_rice', s(0.6)), I('Buffet: Alfredo pasta with mushroom', 'creamy_pasta', s(0.5)),
    I('Buffet: sarson ka saag', 'sarson_saag', S), I('Buffet: shahi batair (1)', 'batair', s(0.5)), I('Buffet: mutton kunna paya', 'paye', S),
    I('Buffet: beef masala biryani', 'mutton_biryani', s(0.7)), I('Buffet: brain masala', 'magaz_masala', s(0.5)), // TODO dish: magaz
    I('Buffet: beef haleem', 'haleem', s(0.7)), I('Buffet: namkeen mutton karahi', 'mutton_karahi', S), I('Buffet: Kashmiri chicken karahi', 'chicken_karahi', S),
    I('Buffet: kat-a-kat', 'kaleji', s(0.6)), // TODO dish: takatak
    I('Buffet: Anarkali chicken handi', 'chicken_handi', S), I('Buffet: shahi zarda', 'zarda', { servings: 0.6 }), I('Buffet: chana curry', 'cholay', S),
    I('Buffet: suji halwa', 'suji_halwa', s(0.6)), I('Buffet: qeema naan', 'cheese_naan', R), I('Buffet: makai ki roti', 'makki_roti', R),
    I('Buffet: Qandhari naan', 'naan', R), I('Buffet: puri', 'puri', S), I('Buffet: kachori', 'kachori', S), I('Buffet: gol gappay', 'gol_gappay', S),
    I('Buffet: gulab jamun (1)', 'gulab_jamun'), I('Buffet: shahi kheer', 'kheer'), I('Buffet: gajar ka halwa', 'gajar_halwa', { servings: 0.6 }),
    I('Buffet: three milk cake (slice)', 'cake_slice'), I('Buffet: tiramisu', 'tiramisu'), I('Buffet: crunch kulfi', 'kulfi'),
    I('Buffet: full dinner plate (typical, adult)', 'mixed_grill', s(2, R)),
  ], { extends: 'khi-lal-qila' }),

  P('kundun-broast-khi4', 'Kundun Broast', K, 'Main Karsaz', 'https://images.dawn.com/news/1175767/10-must-have-food-items-in-karachi-according-to-a-die-hard-karachiite', [
    I('Quarter broast', 'broast'), I('Fries', 'fries'),
  ], { check: true }),

  // ======================= Boat Basin / Clifton =======================
  P('tandoori-hut-khi4', 'Tandoori Hut', K, 'Boat Basin, Clifton Block 5', 'https://www.tandoorihut.com.pk', [
    I('Karachi chicken karahi (per order, ~2 people)', 'chicken_karahi', s(2, R)), I('Peshawari chicken karahi (per order, ~2 people)', 'chicken_karahi', s(2, R)),
    I('Shinwari mutton karahi (per order, ~2 people)', 'mutton_karahi', s(2, R)), I('White chicken karahi (per order, ~2 people)', 'white_karahi', s(2, R)),
    I('White mutton karahi (per order, ~2 people)', 'white_karahi', s(2.1, R)), I('Balochi chicken karahi (per order, ~2 people)', 'chicken_karahi', s(2, R)),
    I('Lamb namkeen karahi (per order, ~2 people)', 'mutton_karahi', s(2, R)), I('Prawn karahi (per order, ~2 people)', 'fish_curry', s(2, R)),
    I('Chicken handi (per person)', 'chicken_handi', R), I('Mutton handi (per person)', 'mutton_qorma', R), I('Butter chicken (per person)', 'butter_chicken', R),
    I('Chicken tikka masala (per person)', 'butter_chicken', R), I('Palak paneer (plate)', 'palak_paneer', R), I('Dal makhani (plate)', 'daal_makhani', R),
    I('Beef nihari handi (plate)', 'nihari', R), I('Paya handi (plate)', 'paye', s(1.3, R)), I('Harisa handi / daleem (plate)', 'haleem', R),
    I('Brain masala handi (plate)', 'magaz_masala', R), // TODO dish: magaz
    I('Katakat handi (plate)', 'takatak', R), // TODO dish: takatak
    I('Qeema masala beef (plate)', 'qeema', R), I('Shahi qorma chicken (per person)', 'chicken_qorma', R), I('Mutton roghan josh (per person)', 'mutton_qorma', R),
    I('Chicken tikka (leg piece)', 'chicken_tikka', R), I('Chicken Bihari boti (plate)', 'behari_boti', s(0.9, R)), I('Beef Bihari kebab (plate)', 'behari_boti', R),
    I('Malai boti (boneless plate)', 'malai_boti', R), I('Dhaga / gola kebab (plate)', 'gola_kebab', R), I('Beef kabab fry (plate of 2)', 'fry_kebab', s(2, R)),
    I('Afghani tikka (beef, plate)', 'behari_boti', R), I('Chicken reshmi kabab roll', 'paratha_roll', R), I('Batair tandoori (1)', 'batair', R),
    I('Chicken chops (plate)', 'chicken_tikka', s(1.5, R)), I('Charga (half chicken)', 'chargha', R), I('Chullu kebab beef (platter with rice)', 'koobideh_kebab', s(3, R)),
    I('Adana kabab (spicy)', 'koobideh_kebab', s(2, R)), I('Chicken shish tawook', 'shish_tawook', s(2, R)), I('Whole lamb leg sajji (shared, per person)', 'lamb_sajji', R),
    I('Kabuli pulao (plate)', 'kabuli_pulao', R), I('Chicken mandi (Mandi Dajaj, plate)', 'chicken_mandi', R), I('Lamb mandi (Mandi Lahem, plate)', 'lamb_mandi', R),
    I('Chicken kabsah rice (plate)', 'chicken_kabsa', R), I('Dum pukht biryani (plate)', 'mutton_biryani', R), I('Chilman chicken biryani (plate)', 'chicken_biryani', R),
    I('Chicken fried rice', 'egg_fried_rice', R), I('Chicken chow mein', 'chow_mein', R), I('Chicken manchurian with rice', 'manchurian', s(1.5, R)),
    I('Chicken shashlik', 'chilli_chicken', R), I('Chicken sizzler', 'grilled_chicken_meal', R), I('Pepper steak', 'steak', R),
    I('Fried fish (portion)', 'fried_fish', s(1.5, R)), I('Finger fish (plate)', 'fried_fish', s(1.5, R)), I('Fish tikka (plate)', 'grilled_fish', R),
    I('Prawn tempura (plate)', 'prawn_tempura', R), I('Surmai fish grill (per kg, shared ~4)', 'grilled_fish', s(4, R)),
    I('Chicken corn soup (bowl)', 'corn_soup', R), I('Hot n sour soup (bowl)', 'hot_sour_soup', R), I('Arabic lentil soup', 'daal_masoor', R),
    I('Hummus', 'hummus', R), I('Mutabbal', 'mutabbal', R), I('Tabbouleh', 'tabbouleh', R), I('Falafel (12 pcs)', 'falafel', s(12, R)),
    I('Halwa puri nashta (halwa 250 g + 2 puri)', 'halwa_puri', R), I('Puri (1)', 'puri', R), I('Omelette (normal)', 'omelette', R),
    I('Aloo paratha', 'aloo_paratha', R), I('Aloo cheese paratha', 'aloo_paratha', s(1.3, R)), I('Chicken cheese paratha', 'paratha', s(1.8, R)),
    I('Mutton cheese paratha', 'paratha', s(2, R)), I('Plain paratha', 'paratha', R), I('Nutella paratha', 'paratha', s(1.6, R)),
    I('Normal naan', 'naan', R), I('Butter naan', 'roghni_naan', R), I('Garlic naan', 'garlic_naan', R), I('Cheese naan', 'cheese_naan', R),
    I('Roghni naan', 'roghni_naan', R), I('Taftan', 'taftan', R), I('Sheermal', 'sheermal', R), I('Khamiri roti', 'tandoori_roti', R),
    I('Chicken boti roll (large)', 'paratha_roll', R), I('Beef Bihari roll', 'paratha_roll', s(1.1, R)), I('Chicken shawarma roll', 'shawarma'),
    I('Shawarma special plate (chicken)', 'shawarma', s(1.5)), I('Zinger burger', 'zinger_burger'), I('Club sandwich', 'club_sandwich'),
    I('Chicken broast (quarter)', 'broast'), I('French fries', 'fries'), I('Tandoori pizza (medium, 2 slices)', 'pizza_slice', s(2)),
    I('Kheer', 'kheer'), I('Rabri', 'rabri'), I('Gajar ka halwa', 'gajar_halwa'), I('Kulfi falooda', 'falooda'), I('Kunafa', 'kunafa'),
    I('Sweet lassi', 'sweet_lassi'), I('Mango lassi', 'sweet_lassi', { servings: 1.2 }), I('Mint lemonade', 'mint_lemonade'),
    I('Mango shake', 'milkshake'), I('Fresh orange juice', 'fresh_juice'), I('Tea', 'chai'), I('Kashmiri tea', 'chai', { servings: 1.3 }),
  ], { extends: 'khi-tandoori-hut' }),

  P('hanifia-khi4', 'Hanifia', K, 'Boat Basin, Clifton; Khadda Market, DHA Phase 5 (and branches)', 'https://hanifia.com', [
    I('Hunter beef burger', 'beef_burger'), // TODO dish: hunter beef
    I('Hunter beef cheese burger', 'beef_burger', { servings: 1.15 }), I('Hunter chicken burger', 'chicken_burger'),
    I('Fried hunter beef with 2 buns', 'beef_burger', { servings: 1.3 }), I('Fried hunter chicken with 2 buns', 'chicken_burger', { servings: 1.4 }),
    I('Hunter beef sandwich', 'club_sandwich', { servings: 0.9 }), I('Hunter beef (per kg, sliced)', 'beef_fry', { servings: 4 }),
    I('Hunter beef gyro', 'shawarma'), I('Hanifia chicken gyro', 'shawarma'), I('Hanifia chicken gyro with cheese', 'shawarma', { servings: 1.15 }),
    I('Beef burger', 'beef_burger'), I('Beef cheese burger', 'beef_burger', { servings: 1.15 }), I('Double decker beef burger', 'beef_burger', { servings: 1.6 }),
    I('Chicken burger', 'chicken_burger'), I('Zinger burger', 'zinger_burger'), I('Zinger cheese burger', 'zinger_burger', { servings: 1.15 }),
    I('Fish burger', 'chicken_burger', { servings: 1.1 }), I('BBQ sandwich', 'club_sandwich'), I('Club sandwich', 'club_sandwich'),
    I('Beef wimpy wrap', 'chicken_wrap'), I('Chicken wimpy wrap', 'chicken_wrap'),
    I('Chatpata broasted chicken (quarter)', 'broast'), I('Plain broasted chicken (quarter)', 'broast'), I('Broasted fish and chips', 'fish_and_chips'),
    I('Nuggets', 'nuggets'), I('Plain fries', 'fries'), I('Mayo fries', 'loaded_fries', { servings: 0.8 }), I('Masala fries', 'fries', { servings: 1.05 }),
    I('Chicken tikka (leg piece)', 'chicken_tikka', S), I('Chicken boti (plate)', 'chicken_boti', s(2.5)), I('Malai boti (plate)', 'malai_boti', S),
    I('Beef Bihari boti (plate)', 'behari_boti', S), I('Beef seekh kabab (plate of 2)', 'seekh_kebab', s(2)), I('Chicken reshmi kabab (plate)', 'reshmi_kebab', S),
    I('Chicken boti with rice', 'grilled_chicken_meal', R), I('Beef seekh kabab with rice', 'seekh_kebab', s(2)), I('BBQ platter', 'mixed_grill', R),
    I('Chicken boti roll', 'paratha_roll', S), I('Chicken malai boti roll', 'paratha_roll', S), I('Hunter beef roll', 'paratha_roll', S),
    I('Half chicken mandi with rice', 'chicken_mandi', R), I('Laham mandi (mutton leg)', 'lamb_mandi', R), I('Paratha', 'paratha', S),
  ]),

  P('sindh-sweets-khi4', 'Sindh Sweets & Bakers', K, 'Shop A6-A7, Jasson Terrace, Block 2, Khayaban-e-Saadi, opp. Bilawal House, Clifton', 'https://sindhsweets.com', [
    I('Gulab jaman (piece)', 'gulab_jamun'), I('Kaalay jaman (piece)', 'gulab_jamun', { servings: 1.1 }), I('Rasgulla (piece)', 'ras_malai', { servings: 0.9 }),
    I('Rasmalai (piece)', 'ras_malai'), I('Bengali cham cham (piece)', 'mithai'), I('Malai cham cham (piece)', 'mithai', { servings: 1.2 }),
    I('Barfi (piece)', 'mithai'), I('Badaam barfi (piece)', 'mithai'), I('Qalakand (piece)', 'mithai'), I('Ladoo motichoor (piece)', 'laddu'),
    I('Ladoo baisan (piece)', 'laddu'), I('Khoya ladoo (piece)', 'laddu', { servings: 1.1 }), I('Balushai (piece)', 'mithai', { servings: 1.4 }),
    I('Jalebi (100 g)', 'jalebi'), I('Habshi halwa (50 g)', 'sohan_halwa', { servings: 0.9 }), I('Karachi halwa (50 g)', 'mithai', { servings: 1.2 }),
    I('Sohan halwa (piece)', 'sohan_halwa'), I('Lacha rabri (katori)', 'rabri'), I('Kheer pyala', 'kheer'), I('Lab-e-shireen (cup)', 'kheer', { servings: 1.1 }),
    I('Doodh dulhari (cup)', 'kheer'), I('Plain kulfi falooda (cup)', 'falooda'), I('Stick kulfi', 'kulfi'), I('Dahi baray (plate)', 'dahi_bhalla'),
    I('Aloo samosa (1)', 'samosa'), I('Keema samosa (1)', 'keema_samosa'), I('Chicken patties (1)', 'patties'), I('Mix nimco (handful)', 'nimko'),
    I('Almond nan khatai (piece)', 'nankhatai'), I('Cake rusk (2)', 'cake_rusk'), I('Plain bakar khani', 'bakarkhani'),
    I('Black forest cake (slice)', 'cake_slice'), I('Chocolate fudge cake (slice)', 'cake_slice', { servings: 1.2 }), I('Pineapple pastry', 'pastry'),
    I('Brownie', 'brownie'), I('Donut', 'donut'), I('Cup cake (2 pcs pack)', 'cupcake', { servings: 1.4 }),
  ]),

  P('bbq-tonight-khi4', 'BBQ Tonight', K, '5/1 Block 5, Boat Basin (Bilawal Chowrangi), Clifton', 'https://www.zameen.com/blog/top-bbq-restaurants-karachi.html', [
    I('Afghani tikka (plate)', 'behari_boti', R), I('Chapli kabab (1)', 'chapli_kebab', R), I('Royal Kabuli pulao (plate)', 'kabuli_pulao', R),
    I('Mutton Behari kabab (plate)', 'behari_boti', s(1.05, R)), I('Lamb chops (plate of 4)', 'mutton_chops', s(4, R)),
    I('Reshmi kabab (plate)', 'reshmi_kebab', R), I('Malai tikka (plate)', 'malai_boti', R), I('Chicken ginger (per person)', 'chicken_jalfrezi', R),
    I('Chicken Bihari (plate)', 'behari_boti', s(0.9, R)), I('BBQ mutton ribs (plate)', 'mutton_chops', s(4, R)), I('Beef ribs (plate)', 'mutton_chops', s(4, R)),
    I('Prawn masala (plate)', 'fish_curry', R), I('Chicken satay (skewers)', 'shish_tawook', s(1.5, R)), I('Trifle (bowl)', 'kheer', { servings: 1.3 }),
  ], { extends: 'bbq-tonight' }),

  P('nihari-inn-khi4', 'Nihari Inn', K, 'Boat Basin, Clifton', 'https://www.zameen.com/blog/popular-night-spots-karachi.html', [
    I('Nalli nihari (plate)', 'nihari', s(1.3)), I('Maghaz nihari (plate)', 'nihari', s(1.25)),
  ], { extends: 'nihari-inn-boat-basin' }),

  P('karachi-broast-khi4', 'Karachi Broast', K, 'Boat Basin, Clifton', 'https://www.zameen.com/blog/popular-night-spots-karachi.html', [
    I('Crispy broast (quarter)', 'broast', { servings: 1.05 }), I('Crispy broast (half)', 'broast', { servings: 2.1 }),
  ], { extends: 'karachi-broast-boat-basin' }),

  P('dera-khi4', 'Dera', K, 'Khayaban-e-Saadi, Boat Basin', 'https://tribune.com.pk/article/76587/in-the-karachi-vs-lahore-food-debate-boat-basin-tips-the-scale-in-favour-of-the-city-of-lights', [
    I('Desi omelette (with nashta)', 'omelette', S), I('Fried eggs (2)', 'anda_fry', s(2)), I('Sweet lassi (glass)', 'sweet_lassi'),
  ], { extends: 'khi-dera' }),

  P('baithak-khi4', 'Baithak Boat Basin', K, 'Boat Basin food street, Clifton Block 5', W(10600564), [
    I('Halwa puri plate', 'halwa_puri', S), I('Cheese paratha', 'paratha', s(1.4)), I('Kabuli pulao (plate)', 'kabuli_pulao', S),
    I('Chapli kabab (1)', 'chapli_kebab', S),
  ], { check: true }),
  P('thali-inn-khi4', 'Thali Inn', K, 'Boat Basin food street, Clifton Block 5', 'https://tribune.com.pk/article/76587/in-the-karachi-vs-lahore-food-debate-boat-basin-tips-the-scale-in-favour-of-the-city-of-lights', [
    I('Chicken tikka (leg piece)', 'chicken_tikka', S), I('Behari kebab (plate)', 'behari_boti', S), I('Naan', 'naan', R),
  ], { check: true }),
  P('zaoq-khi4', 'Zaoq Restaurant', K, 'Dolmen Mall, Block 4, Clifton', 'https://www.zameen.com/blog/best-halwa-puri-karachi.html', [
    I('Halwa puri platter', 'halwa_puri', R),
  ], { check: true }),

  // ======================= Do Darya / DHA Phase 8 =======================
  P('kolachi-khi4', 'Kolachi', K, 'Do Darya, Abdul Sattar Edhi Avenue, DHA Phase 8', 'https://www.zameen.com/blog/do-darya-karachi.html', [
    I('Chicken Peshawari karahi (half, ~2 people)', 'chicken_karahi', s(2, R)), I('Makhni handi (per person)', 'butter_chicken', R),
    I('Chicken reshmi handi (per person)', 'chicken_handi', s(1.2, R)), I('Paneer reshmi handi (per person)', 'palak_paneer', s(1.3, R)),
    I('Mixed katakat (plate)', 'takatak', R), // TODO dish: takatak
    I('Brain masala (plate)', 'magaz_masala', R), // TODO dish: magaz
    I('Mutton sajji (portion)', 'lamb_sajji', R), I('Chicken sajji (quarter)', 'sajji', R), I('Fried fish (portion)', 'fried_fish', s(1.5, R)),
    I('Beef gola kabab (plate)', 'gola_kebab', R), I('Chapli kabab (1)', 'chapli_kebab', R), I('Chicken reshmi kabab (plate)', 'reshmi_kebab', R),
    I('Malai tikka (plate)', 'malai_boti', R), I('Hunza kebab (plate)', 'seekh_kebab', s(2, R)), I('Mutton chops (plate of 4)', 'mutton_chops', s(4, R)),
    I('BBQ jumbo prawns (plate)', 'grilled_fish', R), I('Beef steak with pepper mushroom sauce', 'steak', R), I('Royal Texas burger', 'beef_burger'),
    I('Philly beef and cheese', 'panini', { servings: 1.1 }), I('Spicy Alfredo pasta', 'creamy_pasta'), I('Cheese naan', 'cheese_naan', R),
  ], { extends: 'kolachi-do-darya' }),

  P('sajjad-khi4', 'Sajjad Restaurant', K, 'Do Darya, DHA Phase 8', 'https://www.zameen.com/blog/do-darya-karachi.html', [
    I('Crispy fish (portion)', 'fried_fish', s(1.5, R)), I('Combo steak', 'steak', s(1.2, R)), I('Chicken tandoori sajji (quarter)', 'sajji', R),
    I('Chicken basket', 'fried_chicken', s(3)), I('Chicken chow mein', 'chow_mein', R), I('Chicken jalfrezi (per person)', 'chicken_jalfrezi', R),
    I('Mutton ribs (plate)', 'mutton_chops', s(4, R)), I('Chullu kabab (platter)', 'koobideh_kebab', s(2, R)), I('Chicken malai tikka (plate)', 'malai_boti', R),
    I('Dhagga kabab (plate)', 'gola_kebab', R),
  ], { extends: 'sajjad-do-darya' }),

  P('charcoal-grill-khi4', 'Charcoal BBQ & Grill', K, 'Do Darya, DHA Phase 8', 'https://www.zameen.com/blog/do-darya-karachi.html', [
    I('Charcoal fire steak', 'steak', R), I('Grilled mutton chops (plate of 4)', 'mutton_chops', s(4, R)), I('Steak and shrimps', 'steak', s(1.3, R)),
    I('BBQ grilled chicken', 'grilled_chicken_meal', R), I('Black pepper chicken', 'grilled_chicken_meal', R), I('Grilled Mexican chicken', 'grilled_chicken_meal', s(1.1, R)),
    I('Tarragon steak', 'steak', R), I('Tandoori chicken skewers', 'shish_tawook', s(2, R)),
  ], { extends: 'charcoal-grill-do-darya-khi2' }),

  P('al-habib-do-darya-khi4', 'Al Habib Restaurant', K, 'Do Darya, Abdul Sattar Edhi Avenue, DHA Phase 8', 'https://www.zameen.com/blog/do-darya-karachi.html', [
    I('Malai boti (plate)', 'malai_boti', R), I('Chicken broast (quarter)', 'broast'), I('Chicken reshmi kabab (plate)', 'reshmi_kebab', R),
    I('Mutton chops (plate of 4)', 'mutton_chops', s(4, R)), I('Grilled chicken', 'grilled_chicken_meal', R), I('Black pepper chicken', 'grilled_chicken_meal', R),
    I('Mutton karahi (half, ~2 people)', 'mutton_karahi', s(2, R)), I('Chicken white karahi (half, ~2 people)', 'white_karahi', s(2, R)), I('Naan', 'naan', R),
  ], { check: true }),

  // ======================= DHA / Khadda Market / Bukhari / Zamzama =======================
  P('mirchi-360-khi4', "Mirchi 360's Nawabi Biryani", K, 'Khadda Market, Badar Commercial Area, DHA Phase 5', 'https://blogpakistan.pk/best-biryani-in-karachi/', [
    I('Mutton biryani (single)', 'mutton_biryani', S), I('Zinger burger', 'zinger_burger'), I('Chicken tikka (leg piece)', 'chicken_tikka', S),
    I('Green tikka (leg piece)', 'chicken_tikka', S), I('Malai boti (plate)', 'malai_boti', S), I('Mayo fries', 'loaded_fries', { servings: 0.8 }),
  ], { check: true }),
  P('shahi-biryani-dha-khi4', 'Shahi Biryani', K, 'Khayaban-e-Mujahid, DHA Phase 5', 'https://blogpakistan.pk/best-biryani-in-karachi/', [
    I('Mutton biryani (single)', 'mutton_biryani', S), I('Chicken biryani (single)', 'chicken_biryani', S), I('Plain biryani (single)', 'chicken_biryani', s(0.75)),
    I('Biryani family pack (~4 people)', 'chicken_biryani', s(4)), I('Ginger raita', 'raita'),
  ], { check: true }),
  P('master-juice-khi4', 'Master Juice', K, 'Commercial Street, DHA Phase 2 Extension; Bukhari Commercial, DHA Phase 6', 'https://www.zameen.com/blog/most-popular-juice-bars-karachi.html', [
    I('Halwa puri nashta (plate)', 'halwa_puri', S), I('Seasonal fresh juice (glass)', 'fresh_juice'), I('Smoothie', 'smoothie'),
    I('Mango shake', 'milkshake'), I('Special falooda', 'falooda', { servings: 1.15 }), I('Cold coffee', 'iced_capp'),
  ]),
  P('sherrys-khi4', "Sherry's", K, '5th Commercial Lane, DHA Phase 4', 'https://www.zameen.com/blog/most-popular-juice-bars-karachi.html', [
    I('Seasonal fresh juice (glass)', 'fresh_juice'), I('Milkshake', 'milkshake'), I('Beef burger', 'beef_burger'), I('Club sandwich', 'club_sandwich'),
    I('Pani puri (plate)', 'gol_gappay'), I('Channa chaat (plate)', 'chana_chaat'),
  ], { check: true }),
  P('eaton-dha-khi4', 'Eaton', K, 'DHA Phase 2 market', 'https://images.dawn.com/news/1175767/10-must-have-food-items-in-karachi-according-to-a-die-hard-karachiite', [
    I('Chicken chutney roll', 'paratha_roll', S), I('Beef roll', 'paratha_roll', s(1.05)),
  ], { check: true }),
  P('a-one-rolls-khi4', 'A-One', K, 'DHA Phase 2 market', 'https://images.dawn.com/news/1175767/10-must-have-food-items-in-karachi-according-to-a-die-hard-karachiite', [
    I('Chicken chutney roll', 'paratha_roll', S), I('Beef roll', 'paratha_roll', s(1.05)),
  ], { check: true }),

  P('red-apple-khi4', 'Red Apple', K, 'Khadda Market; Bukhari DHA Phase 6; Bilawal House Clifton; Dolmen Mall; Brooks Chowrangi', 'https://redapple.pk', [
    I('Chicken Bihari roll', 'paratha_roll', S), I('Beef Bihari roll', 'paratha_roll', s(1.1)), I('Chicken reshmi roll', 'paratha_roll', S),
    I('Chicken malai boti roll', 'paratha_roll', S), I('Beef roasted roll', 'paratha_roll', s(1.05)), I('Crispy roll', 'paratha_roll', s(1.1)), I('Pizza roll', 'paratha_roll', s(1.2)),
    I('Chicken tikka (leg piece)', 'chicken_tikka', S), I('Malai boti (plate)', 'malai_boti', S), I('Beef Bihari boti (plate)', 'behari_boti', S),
    I('Reshmi kebab (plate)', 'reshmi_kebab', S), I('Peshawari karahi (half, ~2 people)', 'chicken_karahi', s(2)), I('Boneless chicken handi (per person)', 'chicken_handi', S),
    I('Chicken tikka biryani (single)', 'chicken_biryani', s(1.15)), I('RedApple special biryani (single)', 'chicken_biryani', S), I('Beef biryani (single)', 'mutton_biryani', S),
    I('Chicken chowmein', 'chow_mein'), I('Chicken manchurian with rice', 'manchurian', s(1.5)), I('Chicken chilli dry', 'chilli_chicken'), I('Egg fried rice', 'egg_fried_rice'),
    I('Chicken corn soup', 'corn_soup'), I('Hot sour soup', 'hot_sour_soup'),
    I('Crispy broast (quarter)', 'broast'), I('Crispy chicken burger', 'zinger_burger'), I('Regular beef burger', 'beef_burger'), I('Chicken club sandwich', 'club_sandwich'),
    I('Regular fries', 'fries'), I('Masala mayo fries', 'loaded_fries', { servings: 0.8 }),
    I('Chana chaat', 'chana_chaat'), I('Mix chaat', 'chana_chaat', { servings: 1.2 }), I('Dahi phulki', 'dahi_bhalla'), I('Pani puri', 'gol_gappay'),
    I('Bhel puri', 'chana_chaat'), I('Creamy fruit chaat', 'fruit_chaat', { servings: 1.6 }), I('Ice cream falooda', 'falooda'),
    I('Mango shake', 'milkshake'), I('Sweet lassi', 'sweet_lassi'), I('Mint lemonade', 'mint_lemonade'), I('Fresh mosambi juice', 'fresh_juice'), I('Cappuccino', 'cappuccino'),
  ], { extends: 'red-apple-khi2' }),

  P('desi-gali-khi4', 'Desi Gali', K, 'Bukhari Commercial, DHA Phase 6', 'https://www.zameen.com/blog/best-halwa-puri-karachi.html', [
    I('Dum qeema (plate)', 'qeema', S), I('Lassi (glass)', 'sweet_lassi'), I('Cholay ka salan', 'cholay', S), I('Hot puri (1)', 'puri', S),
  ], { extends: 'desi-gali-dha' }),

  P('delizia-khi4', 'Delizia', K, 'Shahbaz Commercial, DHA', 'https://delizia.pk', [
    I('Glazed donut', 'donut'), I('Boston cream donut', 'donut', { servings: 1.25 }), I('Belgian dream donut', 'donut', { servings: 1.3 }),
    I('Lotus love donut', 'donut', { servings: 1.3 }), I('Mini donut (1)', 'donut', { servings: 0.35 }), I('Box of 6 donuts', 'donut', { servings: 6 }),
    I('Fudge brownie', 'brownie'), I('Nutella brownie', 'brownie', { servings: 1.15 }), I('Chunk cookie', 'chocolate_chip_cookie'),
    I('Belgian malt cake (slice)', 'cake_slice', { servings: 1.2 }), I('Lotus three milk cake (slice)', 'cake_slice', { servings: 1.2 }),
    I('Red velvet cake (slice)', 'cake_slice', { servings: 1.2 }), I('Philadelphia cheesecake (slice)', 'cheesecake'), I('Lotus cheesecake (slice)', 'cheesecake', { servings: 1.1 }),
    I('Carrot cake (slice)', 'cake_slice', { servings: 1.2 }), I('Banana muffin', 'muffin'), I('Blueberry cupcake', 'cupcake'),
    I('Lotus Biscoff sundae', 'sundae'), I('Three milk sundae', 'sundae'),
    I('Latte', 'latte'), I('Cappuccino', 'cappuccino'), I('Spanish latte', 'spanish_latte'), I('Caramel latte', 'caramel_macchiato'),
    I('Iced latte', 'iced_latte'), I('Americano', 'americano'), I('Cortado', 'cortado'), // TODO dish: cortado
    I('Hot chocolate', 'hot_chocolate'), I('Mint mojito', 'mint_lemonade'),
  ], { extends: 'delizia-bakery' }),

  P('hobnob-khi4', 'Hobnob', K, 'Boat Basin and branches', 'https://hobnob.pk', [
    I('Chicken samosa (1)', 'keema_samosa'), I('Potato samosa (1)', 'samosa'), I('Dum qeema patties (1)', 'patties'), I('Mushroom and cheese patties (1)', 'patties'),
    I('Chicken vol-au-vent (1)', 'patties', { servings: 1.1 }), I('Club sandwich', 'club_sandwich'), I('Chicken tikka sandwich', 'grilled_sandwich'),
    I('Classic egg sando', 'grilled_sandwich', { servings: 0.8 }), I('Chicken shawarma wrap', 'shawarma'), I('Chicken Caesar wrap', 'chicken_wrap'),
    I('Chicken lasagna (portion)', 'lasagna'), I('Caesar salad', 'caesar_salad'), I('Fried chicken burger', 'zinger_burger'),
    I('Focaccia Margherita pizza (2 slices)', 'pizza_slice', { servings: 2 }), I('Chicken and mushroom quiche (slice)', 'pastry', { servings: 1.4 }),
    I('Chana chaat (small)', 'chana_chaat'), I('Fruit chaat (small)', 'fruit_chaat'),
    I('Double fudge brownie', 'brownie'), I('Chocolate chunk cookie', 'chocolate_chip_cookie'), I('Red velvet cupcake', 'cupcake'),
    I('Double fudge cake (slice)', 'cake_slice', { servings: 1.2 }), I('Malt cake (slice)', 'cake_slice', { servings: 1.2 }),
    I('Pistachio three milk cake (slice)', 'cake_slice', { servings: 1.2 }), I('New York cheesecake (slice)', 'cheesecake'),
    I('Lemon tart', 'pastry'), I('Butter croissant', 'croissant'), I('Nan khatai (piece)', 'nankhatai'),
    I('Latte', 'latte'), I('Cappuccino', 'cappuccino'), I('Iced Spanish latte', 'spanish_latte'), I('Iced matcha latte', 'matcha_latte'), I('Hot chocolate', 'hot_chocolate'),
  ], { extends: 'hobnob-karachi' }),

  // ======================= Citywide sweet shops / ice cream with outlets in the area =======================
  P('dilpasand-khi4', 'Dilpasand Sweets', K, 'Clifton (entrance) and branches', 'https://dilpasandsweets.com', [
    I('Halwa puri plate', 'halwa_puri', S), I('Puri paratha', 'puri', s(1.5)), I('Gulab jamun (piece)', 'gulab_jamun'), I('Kala jaman (piece)', 'gulab_jamun', { servings: 1.1 }),
    I('Rasmalai (piece)', 'ras_malai'), I('Dhaka cham cham (piece)', 'mithai'), I('Kaju katli (piece)', 'mithai', { servings: 0.6 }),
    I('Moti choor laddu (piece)', 'laddu'), I('Besan laddu (piece)', 'laddu'), I('Balushahi (piece)', 'mithai', { servings: 1.4 }),
    I('Habshi halwa (50 g)', 'sohan_halwa', { servings: 0.9 }), I('Karachi halwa (50 g)', 'mithai', { servings: 1.2 }), I('Sohan papri (piece)', 'sohan_halwa', { servings: 0.6 }),
    I('Jalebi desi ghee (100 g)', 'jalebi', S), I('Rabri (katori)', 'rabri'), I('Kheer (cup)', 'kheer'), I('Kulfi falooda', 'falooda'),
    I('Dahi baray (plate)', 'dahi_bhalla'), I('Bhel puri (plate)', 'chana_chaat'), I('Aloo samosa (1)', 'samosa'), I('Chicken samosa (1)', 'keema_samosa'),
    I('Chicken patties (1)', 'patties'), I('Mix nimko (handful)', 'nimko'), I('Dilpasand lassi (glass)', 'sweet_lassi'),
    I('Chicken malai boti roll', 'paratha_roll', S), I('Chicken tikka (leg piece)', 'chicken_tikka', S), I('Beef seekh kabab (1)', 'seekh_kebab', S),
    I('Chicken chargha (half)', 'chargha', S), I('Club sandwich', 'club_sandwich'), I('Chicken shawarma roll', 'shawarma'), I('Chicken chow mein', 'chow_mein'),
    I('Black forest pastry', 'pastry'), I('Brownie', 'brownie'), I('Cake rusk (2)', 'cake_rusk'), I('Badam nan khatai (piece)', 'nankhatai'),
  ], { extends: 'dilpasand' }),

  P('dacca-sweets-khi4', 'Dacca Sweets & Bakers', K, 'branches citywide', 'https://daccasweets.com', [
    I('Dacca cham cham (piece)', 'mithai'), I('Malai curry (piece)', 'ras_malai', { servings: 1.2 }), I('Ras malai (piece)', 'ras_malai'),
    I('Sponge rasgulla with syrup (piece)', 'ras_malai', { servings: 0.9 }), I('Gulab jamun (piece)', 'gulab_jamun'), I('Kala jamun (piece)', 'gulab_jamun', { servings: 1.1 }),
    I('Sundesh (piece)', 'mithai', { servings: 0.8 }), I('Kalakand (piece)', 'mithai'), I('Motichoor laddo (piece)', 'laddu'), I('Besan laddo (piece)', 'laddu'),
    I('Mishti dahi (cup)', 'kheer', { servings: 0.9 }), I('Meethay dahi balay (plate)', 'dahi_bhalla', { servings: 1.1 }), I('Jalebi (100 g)', 'jalebi'),
    I('Rabri (katori)', 'rabri'), I('Gajar halwa (katori)', 'gajar_halwa'), I('Habshi halwa (50 g)', 'sohan_halwa', { servings: 0.9 }), I('Sohan halwa (piece)', 'sohan_halwa'),
    I('Aloo samosa (1)', 'samosa'), I('Qeema samosa (1)', 'keema_samosa'), I('Chicken samosa (1)', 'keema_samosa'), I('Chicken patties (1)', 'patties'),
    I('Vegetable patties (1)', 'patties', { servings: 0.85 }), I('Chicken sandwich (single)', 'grilled_sandwich', { servings: 0.6 }),
    I('Mix nimco (handful)', 'nimko'), I('Nan khatai (piece)', 'nankhatai'), I('Cake rusk (2)', 'cake_rusk'), I('Bakar khani', 'bakarkhani'), I('Sheermal', 'sheermal'),
    I('Black forest pastry', 'pastry'), I('Chocolate fudge pastry', 'pastry', { servings: 1.1 }), I('Chocolate brownie', 'brownie'), I('Cup cake', 'cupcake'),
  ], { extends: 'dacca-sweets' }),

  P('peshawari-ice-cream-khi4', 'Peshawari Ice Cream', K, 'Preedy Street, Saddar (since 1948) and branches', 'https://peshawariicecream.pk', [
    I('Kulfa ice cream (2 scoops)', 'ice_cream', { servings: 1.1 }), I('Sharifa ice cream (2 scoops)', 'ice_cream'), I('Kajoo rabri ice cream (2 scoops)', 'ice_cream', { servings: 1.15 }),
    I('Anjeer ice cream (2 scoops)', 'ice_cream'), I('Chikoo ice cream (2 scoops)', 'ice_cream'), I('Plain falooda', 'falooda', { servings: 0.85 }),
    I('Special Shikarpuri piyala', 'falooda', { servings: 1.1 }), I('Peshawari ice cream shake', 'milkshake', { servings: 1.3 }), I('Mango shake', 'milkshake'),
    I('Khajoor shake', 'milkshake', { servings: 1.15 }), I('Cold coffee', 'iced_capp'), I('Anaar juice', 'fresh_juice'), I('Kinoo juice', 'fresh_juice'), I('Falsa juice', 'fresh_juice'),
  ], { extends: 'peshawari-ice-cream-khi2' }),

  P('iceberg-khi4', 'Iceberg Creamery', K, 'Saddar and branches', 'https://iceberg.pk', [
    I('Crunch kulfi', 'kulfi', { servings: 1.2 }), I('Badam zafran kulfi', 'kulfi'), I('Pista kulfi', 'kulfi'), I('Khoya kulfi', 'kulfi', { servings: 1.1 }),
    I('Mango kulfi', 'kulfi'), I('Diet kulfi', 'kulfi', { servings: 0.7 }), I('Kaju rabri (2 scoops)', 'ice_cream', { servings: 1.15 }),
    I('Pista kulfa (2 scoops)', 'ice_cream', { servings: 1.1 }), I('Chocolate fudge brownie (2 scoops)', 'ice_cream', { servings: 1.15 }),
    I('Strawberry cheesecake (2 scoops)', 'ice_cream', { servings: 1.1 }), I('Falsa sorbet (2 scoops)', 'ice_cream', { servings: 0.6 }),
    I('Ice cream cake (slice)', 'cake_slice', { servings: 1.1 }),
  ], { extends: 'iceberg-khi2' }),
];
