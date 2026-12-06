// Rawalpindi: Kartarpura, the old-city bazaars, Saddar, Satellite Town, Chandni Chowk, Shamsabad, Lal Kurti, Westridge,
// Chaklala and Bahria Town. Researched Dec 2026 from Dawn and Images (Kartarpura, Bhabra Bazaar, Lal Kurti, nihari
// and Shinwari features, 2011-2025), The News, Express Tribune (Shahadat Naan Centre, Kabaddi Bazaar chana, Banni
// kulcha), Arab News/AFP (Akbar Jee siri paye, 2024), BlogPakistan (Kartarpura sehri round-up and Rawalpindi
// restaurant list), Wanderlog place pages (the Google reviews they quote), Foodies Pakistan restaurant pages (dishes
// they list from each menu card) and foodpanda listing snippets (item names and portions only). Menu items are dishes
// these sources name. No Rawalpindi place publishes nutrition, so every item is a QK estimate from the closest dish
// model, at the oil level that kind of place cooks with (S = karahi, BBQ, nihari, paye and street fry). Places marked
// `check` were weakly sourced (old article, vague spot, or only a few dishes named).
//
// Entries with `extends` add items to a place already in the database (same name and city; buildPlaces merges them).
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const FP = (slug) => `https://foodiespakistan.pk/rawalpindi/${slug}/`;
const DAWN = (id) => `https://www.dawn.com/news/${id}`;
const BPK_SEHRI = 'https://blogpakistan.pk/?p=37113';
const BPK_RWP = 'https://blogpakistan.pk/restaurants-in-rawalpindi/';
const NIHARI_PINDI = 'https://images.dawn.com/news/1175994';
const C = 'Rawalpindi';

export const RWP_PLACES = [
  // ---------------- Kartarpura food street (Banni Chowk to Murree Road): breakfast and sehri ----------------
  P('akbar-jee-siri-paye-rwp', 'Akbar Jee Siri Paye & Chana', C, 'Kartarpura Food Street', 'https://www.arabnews.pk/node/2489331', [
    I('Goat siri paye (plate, ~375 g, Rs500)', 'paye', { ...S, servings: 1.5 }), // TODO dish: siri_paye
    I('Beef / buffalo siri paye (plate, ~375 g, Rs600)', 'paye', { ...S, servings: 1.6 }), // TODO dish: siri_paye
    I('Chana (plate)', 'cholay', S), I('Paye with chana (mixed plate)', 'paye', { ...S, servings: 1.3 }),
    I('Khamiri naan', 'naan', R), I('Lassi (glass)', 'sweet_lassi')]),
  P('kala-khan-rwp', 'Kala Khan Nihari', C, 'Kartarpura', W(2907165), [
    I('Channay (plate)', 'cholay', S), I('Nihari with naan (plate + 1 naan)', 'nihari', { ...S, servings: 1.65 })],
  { extends: 'kala-khan' }),
  P('sufi-naan-centre-rwp', 'Sufi Naan Centre', C, 'Kartarpura (serving naan since before 1947)', DAWN(1308706), [
    I('Aloo naan (potato stuffed)', 'aloo_paratha', { ...R, servings: 1.2 }), // TODO dish: stuffed naan
    I('Chicken naan (chicken stuffed)', 'naan', { ...R, servings: 1.4 }), I('Qeema naan (beef mince stuffed)', 'naan', { ...R, servings: 1.5 }),
    I('Plain naan', 'naan', R), I('Khoye wale chanay (plate)', 'cholay', { ...S, servings: 1.1 }),
    I('Halwa puri plate (2 puri, halwa, cholay)', 'halwa_puri', S)]),
  P('shahadat-naan-centre-rwp', 'Shahadat Naan Centre', C, 'Kartarpura Food Street (about 50 years old)', 'https://tribune.com.pk/story/2381761/entertainment', [
    I('Toasted sesame naan (milk dough)', 'naan', R), I('Desi ghee paratha', 'paratha', S),
    I('Roghni naan (desi ghee)', 'roghni_naan', S), I('Chicken paratha', 'aloo_paratha', { ...S, servings: 1.1 }), // TODO dish: chicken paratha
    I('Qeema paratha', 'aloo_paratha', { ...S, servings: 1.2 })]), // TODO dish: qeema paratha
  P('shakeel-lahori-chaney-rwp', 'Shakeel Lahori Chaney', C, 'Kartarpura', BPK_SEHRI, [
    I('Tawa chicken (barbecued then fried in spices, plate)', 'tawa_chicken', S), I('Lahori chanay (plate)', 'cholay', S),
    I('Naan', 'naan', R)], { check: true }),
  P('billa-kachori-halwa-puri-rwp', 'Billa Kachori & Halwa Puri', C, 'Kartarpura', BPK_SEHRI, [
    I('Halwa puri plate (2 puri, halwa, cholay)', 'halwa_puri', S), I('Puri (each)', 'puri', S), I('Suji halwa (portion)', 'suji_halwa', S),
    I('Kachori (each)', 'kachori', S), I('Aloo cholay (plate)', 'cholay', S)], { check: true }),
  P('al-madina-milk-shop-rwp', 'Al Madina Milk Shop', C, 'Kartarpura', BPK_SEHRI, [
    I('Thick lassi (cup, pure dahi)', 'sweet_lassi', { servings: 1.1 }), I('Namkeen lassi (glass)', 'salted_lassi'),
    I('Doodh (glass)', 'milk_glass')], { check: true }),
  P('shahinshah-shinwari-rwp', 'Shahinshah Shinwari', C, 'Kartarpura', BPK_SEHRI, [
    I('Mutton Shinwari karahi (half kg, ~2 people)', 'mutton_karahi', { ...S, servings: 2.25 }),
    I('Mutton Shinwari karahi (1 kg, ~4 people)', 'mutton_karahi', { ...S, servings: 4.5 }),
    I('Reshmi kabab (2)', 'reshmi_kebab', S), I('Naan', 'naan', R)], { check: true }),
  P('sufi-restaurant-kartarpura-rwp', 'Sufi Restaurant (Kartarpura)', C, 'Kartarpura', DAWN(1317235), [
    I('Halwa puri plate (2 puri, halwa, cholay)', 'halwa_puri', S), I('Channay makhni with naan', 'cholay', { ...S, servings: 1.1 }),
    I('Lassi (glass)', 'sweet_lassi')], { check: true }),
  P('majeed-breakfast-centre-rwp', 'Majeed Breakfast Centre', C, 'Kartarpura area', 'https://www.thenews.com.pk/print/629841-rawalpindi-a-city-famous-for-traditional-breakfast', [
    I('Halwa puri plate (2 puri, halwa, cholay)', 'halwa_puri', S), I('Paratha', 'paratha', S),
    I('Nihari (plate)', 'nihari', S), I('Murgh channa (plate)', 'cholay', { ...S, servings: 1.2 }),
    I('Siri paye (plate)', 'paye', { ...S, servings: 1.5 }), // TODO dish: siri_paye
    I('Meethi lassi (glass)', 'sweet_lassi'), I('Namkeen lassi (glass)', 'salted_lassi')], { check: true }),
  P('bala-tikka-rwp', 'Bala Tikka House', C, 'Saidpur Rd, Kartarpura', BPK_RWP, [
    I('Namkeen karahi (per person)', 'mutton_karahi', { ...S, servings: 1.5 }),
    I('Mutton karahi (per person)', 'mutton_karahi', { ...S, servings: 1.5 }),
    I('Chicken karahi, butter (per person)', 'chicken_karahi', { ...S, servings: 1.5 }),
    I('Taka tak (plate)', 'takatak', S), // TODO dish: takatak
    I('Dumpukht (per person)', 'dampukht', { ...S, servings: 1.2 }), I('Maghaz masala (plate)', 'magaz_masala', { ...S, servings: 1.2 }), // TODO dish: magaz
    I('Kebab karahi in desi ghee (per person)', 'seekh_kebab', { ...S, servings: 3 }),
    I('Boti karahi in desi ghee (per person)', 'chicken_boti', { ...S, servings: 2.5 }),
    I('Chicken broast (quarter)', 'broast', S)], { extends: 'bala-tikka' }),

  // ---------------- Old city: Bhabra Bazaar, Kashmiri Bazaar, Sabzi Mandi, Banni, Kabaddi Bazaar ----------------
  P('lajawab-dahi-bhallay-rwp', 'Lajawab Dahi Bhallay Centre', C, 'Bhabra Bazaar food street', DAWN(1331459), [
    I('Dahi bhallay (plate)', 'dahi_bhalla', S), I('Chana chaat (plate)', 'chana_chaat'), I('Fruit chaat (plate)', 'fruit_chaat')],
  { check: true }),
  P('lucky-dahi-baray-rwp', 'Lucky Dahi Baray', C, 'Bhabra Bazaar', DAWN(1139122), [
    I('Fruit chaat (plate)', 'fruit_chaat'), I('Dahi baray with papri and boondi (large plate)', 'dahi_bhalla', { ...S, servings: 1.3 })],
  { extends: 'lucky-dahi-baray' }),
  P('saddiq-sweet-shop-rwp', 'Saddiq Sweet Shop', C, 'Kashmiri Bazaar', DAWN(1317235), [
    I('Halwa puri plate (2 puri, halwa, cholay)', 'halwa_puri', S), I('Extra puri', 'puri', S), I('Suji halwa (portion)', 'suji_halwa', S),
    I('Cholay (plate)', 'cholay', S)], { check: true }),
  P('pehalwan-nihari-rwp', 'Pehalwan Nihari', C, 'Kashmiri Bazaar', NIHARI_PINDI, [
    I('Beef nihari (plate)', 'nihari', S), I('Nalli nihari (plate)', 'nihari', { ...S, servings: 1.3 }),
    I('Kulcha (sesame)', 'kulcha', R)], { check: true }),
  P('khurram-nihari-rwp', 'Khurram Nihari', C, 'Khayaban-e-Sir Syed', NIHARI_PINDI, [
    I('Beef nihari (plate)', 'nihari', S), I('Nihari with maghaz (plate)', 'nihari', { ...S, servings: 1.25 }), I('Naan', 'naan', R)],
  { check: true }),
  P('haji-bashir-kulcha-rwp', 'Haji Bashir Naan Shop (Kashmiri kulcha)', C, 'near Banni Chowk', 'https://tribune.com.pk/story/459486/blogs', [
    I('Kashmiri kulcha (salty biscuit, 1)', 'bakarkhani', { servings: 0.8 }), // TODO dish: kashmiri kulcha
    I('Kashmiri kulcha (dozen)', 'bakarkhani', { servings: 9.6 }), I('Naan', 'naan', R), I('Tandoori roti', 'tandoori_roti')], { check: true }),
  P('sufi-hameed-chana-rwp', 'Sufi Hameed Chana Stall', C, 'Kabaddi Bazaar, Saddar', 'https://tribune.com.pk/story/2270095/entertainment', [
    I('Spicy chana with mango chutney and 12-spice pickle (plate, Rs80)', 'chana_chaat', { servings: 1.1 })], { check: true }),
  P('babar-samosa-rwp', 'Babar Samosa', C, 'Dehri Hassanabad (off Saddar)', DAWN(1387375), [
    I('Aloo samosa (each)', 'samosa', S), I('Samosa chaat with chickpeas and chutneys (plate)', 'samosa_chaat', S),
    I('French fries (plate)', 'fries', S)], { check: true }),

  // ---------------- Lal Kurti and the Cantonment ----------------
  P('tariq-paya-shop-rwp', "Tariq's Paya Shop", C, 'Lal Kurti, Rawalpindi Cantt (open ~5-7 am)', 'https://images.dawn.com/news/1176093', [
    I('Beef siri paya / bong paya (plate)', 'paye', { ...S, servings: 1.6 }), // TODO dish: siri_paye
    I('Goat paya (plate)', 'paye', { ...S, servings: 1.5 }), I('Sesame kulcha', 'kulcha', R)], { check: true }),
  P('big-bites-lalkurti-rwp', 'Big Bites Lalkurti', C, '499-B-1 Arif Jan Rd, Tarakabad, Lalkurti', FP('big-bites-lalkurti'), [
    I('Zinger burger', 'zinger_burger', S), I('Cheese bomb burger', 'zinger_burger', { ...S, servings: 1.2, topping: true }),
    I('Afghani wrap', 'shawarma', S), I('Zinger wrap', 'chicken_wrap', S), I('Crispy chicken wings (6)', 'wings', S),
    I('Masala fries (regular)', 'fries', S), I('Lamb burger', 'beef_burger', S),
    I('Budget deal (2 zingers + masala fries + 2 drinks), per person', 'zinger_burger', { ...S, servings: 1.6 }),
    I('Mega deal (3 zingers + 10 wings + large drink), per person of 3', 'zinger_burger', { ...S, servings: 2 })], { check: true }),

  // ---------------- Saddar, Haider Road, Kashmir Road, Murree Road ----------------
  P('aseel-shinwari-rwp', 'Aseel Shinwari Restaurant', C, 'Kashmir Rd near Mareer Chowk, Saddar', W(3661795), [
    I('Dumba karahi (half kg, ~2 people)', 'mutton_karahi', { ...S, servings: 2.4 }),
    I('Dumba karahi (1 kg, ~4 people)', 'mutton_karahi', { ...S, servings: 4.8 }),
    I('Mutton Shinwari karahi, shoulder (half kg)', 'mutton_karahi', { ...S, servings: 2.25 }),
    I('Lamb namkeen tikka (plate)', 'lamb_tikka', S), I('Mutton chops (4 pieces)', 'mutton_chops', { ...S, servings: 4 }),
    I('Naan', 'naan', R)]),
  P('saltish-shinwari-rwp', 'Saltish Shinwari', C, 'Haider Rd, Saddar', DAWN(1153785), [
    I('Mutton karahi (half kg, ~2 people)', 'mutton_karahi', { ...S, servings: 2.25 }),
    I('Mutton karahi (1 kg, ~4 people)', 'mutton_karahi', { ...S, servings: 4.5 }),
    I('Dumpukht (per person)', 'dampukht', { ...S, servings: 1.3 }), I('Shoulder tikka (plate)', 'lamb_tikka', S),
    I('Lamb chops (4)', 'mutton_chops', { ...S, servings: 4 }), I('Naan', 'naan', R)], { check: true }),
  P('new-shinwari-kashmir-rd-rwp', 'New Shinwari (Kashmir Road)', C, 'Kashmir Rd, Saddar', DAWN(1153785), [
    I('Mutton karahi (half kg, ~2 people)', 'mutton_karahi', { ...S, servings: 2.25 }),
    I('Dumpukht (per person)', 'dampukht', { ...S, servings: 1.3 }), I('Lamb tikka (plate)', 'lamb_tikka', S),
    I('Seekh kebab (2)', 'seekh_kebab', { ...S, servings: 2 }), I('Naan', 'naan', R)], { check: true }),
  P('muhammadi-nahari-rwp', 'Muhammadi Nahari House', C, 'Bank Rd food street, Saddar; Commercial Market', 'https://www.foodpanda.pk/restaurant/u0qe/muhammadi-nahari-house-saddar', [
    I('Beef nihari (full plate)', 'nihari', { ...S, servings: 1.2 }), I('Beef nihari (single)', 'nihari', S),
    I('Nalli (extra, separate)', 'nihari', { ...S, servings: 0.4 }), I('Naan', 'naan', R)], { check: true }),
  P('new-waris-nehari-rwp', 'New Waris Nehari', C, 'Rizwan Arcade, Adam Jee Rd, Saddar', 'https://www.foodpanda.pk/restaurant/ik7t/new-waris-nehari/reviews', [
    I('Beef nihari (plate)', 'nihari', S), I('Nalli nihari (plate)', 'nihari', { ...S, servings: 1.3 }), I('Naan', 'naan', R)], { check: true }),
  P('monal-downtown-rwp', 'Monal Downtown', C, 'Murree Rd, Saddar', W(2925838), [
    I('Mutton champ masala (plate)', 'mutton_chops', { ...S, servings: 4 }), I('Butter chicken', 'butter_chicken', { ...R, servings: 1.2 }),
    I('Thai chilli garlic fish', 'chilli_chicken', { ...R, servings: 1.1 }), I('Monal special pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 })],
  { check: true }),
  P('the-monal-rwp', 'The Monal Rawalpindi', C, 'Murree Rd / Sadi Rd, Saddar', FP('the-monal'), [
    I('Monal Pakistani platter (mix grill, karahi, biryani), per person', 'mixed_grill', { ...R, servings: 1.2 }),
    I('Monal Chinese platter (egg fried rice with Manchurian or shashlik)', 'egg_fried_rice', { ...R, servings: 1.6 }),
    I('Mutton karahi in desi ghee (per person)', 'mutton_karahi', { ...S, servings: 1.3 }),
    I('Chicken makhni handi (per person)', 'butter_chicken', { ...R, servings: 1.2 }),
    I('Chicken karahi + seekh kebab combo (per person, with naan)', 'chicken_karahi', { ...R, servings: 1.7 }),
    I('Chicken handi (800 g, 4-person deal), per person', 'chicken_handi', { ...R, servings: 0.85 }),
    I('Mutton masala biryani platter', 'mutton_biryani', { ...R, servings: 1.2 }),
    I('Cheese naan', 'cheese_naan', R), I('Chicken reshmi kebab (2)', 'reshmi_kebab', R),
    I('Mutton chops (4)', 'mutton_chops', { ...R, servings: 4 }), I('Chicken steak with white sauce', 'grilled_chicken_meal', R),
    I('Kabuli pulao', 'kabuli_pulao', R), I('Gol gappay (plate of 6)', 'gol_gappay'),
    I('Alfredo pasta with grilled chicken', 'creamy_pasta', R), I('Molten lava cake with ice cream', 'lava_cake', { servings: 1.4 }),
    I('Sunday brunch: halwa puri plate', 'halwa_puri', R), I('Sunday brunch: nihari (plate)', 'nihari', R)]),
  P('lasania-rwp', 'Lasania Restaurant', C, 'Sehgal Plaza, Murree Rd, Saddar', FP('lasania-restaurant'), [
    I('Chicken steam roast (half chicken)', 'roast_chicken', { ...R, servings: 1.8 }),
    I('Mutton karahi (per person)', 'mutton_karahi', { ...R, servings: 1.2 }), I('Chicken karahi (per person)', 'chicken_karahi', { ...R, servings: 1.2 }),
    I('Boneless chicken Chinioti handi (per person)', 'chicken_handi', { ...R, servings: 1.2 }),
    I('Chicken white handi (per person)', 'white_karahi', R), I('Brain masala handi (per person)', 'magaz_masala', { ...R, servings: 1.2 }), // TODO dish: magaz
    I('Mutton champ roast (4 pieces)', 'mutton_chops', { ...R, servings: 4 }), I('Chicken tikka piece (leg)', 'chicken_tikka', R),
    I('Chicken malai tikka (8 pieces)', 'malai_boti', R), I('Chicken seekh kabab (2)', 'seekh_kebab', { ...R, servings: 2 }),
    I('Batair roast (2 quail)', 'batair', R), I('Finger fish (plate)', 'fried_fish', { ...R, servings: 1.5 }),
    I('Grilled BBQ fish', 'grilled_fish', R), I('Chicken jalfrezi', 'chicken_jalfrezi', { ...R, servings: 1.2 }),
    I('Chicken ginger', 'chicken_jalfrezi', { ...R, servings: 1.2 }), I('Sizzling chicken Manchurian', 'manchurian', { ...R, servings: 1.2 }),
    I('Beef chilli dry', 'chilli_chicken', { ...R, servings: 1.1 }), I('Lasania special rice', 'egg_fried_rice', { ...R, servings: 1.2 }),
    I('Russian salad', 'salad', { servings: 2.5 }), I('Roghni naan', 'roghni_naan', R), I('Garlic naan', 'garlic_naan', R), I('Kulcha', 'kulcha', R)],
  { extends: 'lasania-isb2' }),
  P('chung-pa-rwp', 'Chung Pa Chinese Restaurant', C, '163 Majeed Plaza, Bank Rd, Saddar (since 1989)', FP('chungpa-chinese-restaurant'), [
    I('Chung Pa special soup (bowl)', 'corn_soup', { ...R, servings: 1.2 }), I('Hot & sour soup (bowl)', 'hot_sour_soup', R),
    I('Thai soup (bowl)', 'tom_yum', R), I('Chicken almond soup (bowl)', 'corn_soup', { ...R, servings: 1.2 }), I('Chicken corn soup (bowl)', 'corn_soup', R),
    I('Chicken masala rice (full)', 'egg_fried_rice', { ...R, servings: 1.6 }), I('Egg fried rice (full)', 'egg_fried_rice', { ...R, servings: 1.6 }),
    I('Mongolian beef', 'chilli_chicken', { ...R, servings: 1.3 }), I('Beef chilli dry', 'chilli_chicken', { ...R, servings: 1.3 }),
    I('Chicken shashlik with rice', 'chilli_chicken', { ...R, servings: 1.6 }), I('Chicken Manchurian (full)', 'manchurian', { ...R, servings: 1.5 }),
    I('Fried chicken drumsticks (6)', 'wings', { ...R, servings: 1.3 }), I('Finger fish with chips', 'fish_and_chips', { ...R, servings: 0.8 }),
    I('Special fried prawns (6)', 'prawn_tempura', R), I('Jumbo fried prawns', 'prawn_tempura', { ...R, servings: 1.4 }),
    I('Black pepper chicken', 'chilli_chicken', { ...R, servings: 1.2 }),
    I('Family deal, 4-5 persons (soup, chow mein, rice, finger fish, Manchurian), per person', 'chow_mein', { ...R, servings: 1.6 })],
  { extends: 'chung-pa-rwp-as' }),
  P('mei-kong-rwp', 'Mei Kong', C, '32 Haider Rd, Saddar', BPK_RWP, [
    I('Chef special jumbo prawns', 'prawn_tempura', { ...R, servings: 1.4 }), I('Fish crackers (basket)', 'nimko', { servings: 2 }),
    I('Oyster fish', 'manchurian', { ...R, servings: 1.2 })], { extends: 'mei-kong-rwp-as' }),
  P('yakhni-center-rwp', 'Chicken Yakhni Center', C, 'Saddar', 'https://arab.news/5pqxa', [
    I('Yakhni with egg (bowl)', 'yakhni', { servings: 1.4 })], { extends: 'yakhni-center', check: true }),

  // ---------------- Satellite Town, Commercial Market, 6th Road, Chandni Chowk ----------------
  P('refreshment-center-rwp', 'The Refreshment Center', C, '31-B Commercial Market Rd, Satellite Town', 'https://davidsbeenhere.com/2021/06/07/video-pindi-street-food-breakfast-of-champions-nihari-halwa-puri-in-rawalpindi-pakistan/', [
    I('Beef nihari (plate)', 'nihari', S), I('Maghaz (brains, served separately)', 'magaz_masala', { ...S, servings: 0.6 }), // TODO dish: magaz
    I('Roghni naan', 'roghni_naan', R), I('Channa (plate)', 'cholay', S), I('Malai-topped lassi (glass)', 'sweet_lassi', { servings: 1.2 })],
  { extends: 'refreshment-center-isb2' }),
  P('jazeera-food-rwp', 'Jazeera Food', C, 'Commercial Market Rd, B-Block, Satellite Town', 'https://www.graana.com/blog/street-food-in-islamabad-and-rawalpindi/', [
    I('Chicken pulao (plate)', 'chicken_pulao', R), I('Chicken tikka pulao', 'chicken_pulao', { ...R, servings: 1.15 }),
    I('Masala biryani', 'chicken_biryani', R), I('Daleem daal chawal (plate)', 'khichdi', { ...R, servings: 1.3 }),
    I('Daal chawal (plate)', 'daal_masoor', { ...R, servings: 0.8 }), // TODO dish: daal chawal plate
    I('Daal chawal with shami kabab', 'khichdi', { ...R, servings: 1.6 }), I('Chicken karahi (per person)', 'chicken_karahi', { ...R, servings: 1.2 }),
    I('Haleem (bowl)', 'haleem', R), I('BBQ platter (per person)', 'mixed_grill', R), I('Zinger burger', 'zinger_burger', R),
    I('Chicken handi (single)', 'chicken_handi', R)], { check: true }),
  P('zam-zam-rwp', 'Zam Zam Restaurant', C, '4th St, Commercial Market Rd (opp. New Town), D-Block, Satellite Town', FP('zam-zam-restaurant-2'), [
    I('Zam Zam special pizza (slice)', 'cheesy_pizza_slice', R), I('Chicken malai boti pizza (slice)', 'cheesy_pizza_slice', R),
    I('Bar BQ chicken pizza (slice)', 'cheesy_pizza_slice', R), I('Medium pizza (whole, 6 slices)', 'cheesy_pizza_slice', { ...R, servings: 6 }),
    I('Zam Zam special burger', 'zinger_burger', { ...R, servings: 1.2 }), I('Chicken cheese lasagna', 'lasagna', R),
    I('Chicken paratha roll', 'paratha_roll', S), I('Special cream fruit chaat', 'fruit_chaat', { servings: 1.6 }),
    I('Special dahi bhallay (plate)', 'dahi_bhalla', S), I('Mix chana chaat (plate)', 'chana_chaat'),
    I('Crispy gol gappay (plate of 6)', 'gol_gappay', S), I('Mango / banana / chocolate milkshake', 'milkshake'),
    I('Fresh juice (glass)', 'fresh_juice'), I('Ice cream shake', 'milkshake', { servings: 1.3 })], { check: true }),
  P('western-grill-rwp', 'Western Grill', C, 'B-Block, Satellite Town', FP('western-grill'), [
    I('Tarragon steak', 'steak', R), I('Mushroom steak', 'steak', { ...R, servings: 1.05 }), I('Mexican steak', 'steak', R),
    I('Pepper steak', 'steak', R), I('Twin steak', 'steak', { ...R, servings: 1.4 }), I('Grilled chicken burger', 'chicken_burger', { ...R, servings: 1.3 }),
    I('Zinger burger', 'zinger_burger', R), I('Western special burger', 'beef_burger', R), I('Club sandwich', 'club_sandwich', R),
    I('Mix platter (per person)', 'mixed_grill', R), I('Chicken mandi platter (quarter chicken)', 'chicken_mandi', R),
    I('Chicken tikka boti (one seekh)', 'chicken_boti', S), I('Chicken seekh kabab (2)', 'seekh_kebab', { ...S, servings: 2 }),
    I('Malai boti (8 pieces)', 'malai_boti', R), I('Alfredo pasta', 'creamy_pasta', R), I('Penne pasta', 'pasta_arrabbiata', R),
    I('Crunchy fried chicken (2 pieces)', 'fried_chicken', { ...R, servings: 2 }), I('Mint margarita', 'mint_lemonade'),
    I('Pina colada', 'smoothie'), // TODO dish: pina colada mocktail
    I('Molten lava cake', 'lava_cake')]),
  P('zaifys-rwp', "Zaify's Restaurant", C, '57-B, B-Block, Satellite Town', FP('zaifys'), [
    I("Zaify's special soup (bowl)", 'corn_soup', { ...R, servings: 1.2 }), I('Chicken handi (per person)', 'chicken_handi', { ...R, servings: 1.2 }),
    I('Tawa qeema (plate)', 'qeema', { ...S, servings: 1.3 }), I('Special tawa chargha (half chicken)', 'chargha', R),
    I('BBQ platter (per person)', 'mixed_grill', R), I('Tarragon steak', 'steak', R), I('Mushroom steak', 'steak', { ...R, servings: 1.05 }),
    I('Twin steaks platter', 'steak', { ...R, servings: 1.5 }), I('Chicken chowmein', 'chow_mein', R), I('Chicken Manchurian with rice', 'manchurian', { ...R, servings: 1.4 }),
    I('Kung pao chicken', 'chilli_chicken', R)]),
  P('bamboo-fast-food-rwp', 'Bamboo Fast Food', C, 'Shehnaz Plaza, near Chandni Chowk, Asghar Mall Scheme (since 1986)', FP('bamboo-fast-food'), [
    I('Chicken chilli dry with rice', 'chilli_chicken', { ...R, servings: 1.5 }), I('Chicken chow mein', 'chow_mein', R),
    I('Fish chow mein', 'chow_mein', R), I('Chicken shashlik with rice', 'chilli_chicken', { ...R, servings: 1.5 }),
    I('Crunch burger', 'zinger_burger', S), I('Chicken fillet burger', 'zinger_burger', S), I('Big beef burger', 'beef_burger', R),
    I('Fish burger', 'chicken_burger', { ...S, servings: 1.2 }), I('Chicken paratha roll', 'paratha_roll', S),
    I('Fried finger fish (plate)', 'fried_fish', { ...S, servings: 1.5 }), I('Fish and chips (fish meal)', 'fish_and_chips', S),
    I('Chicken wings & chips', 'wings', { ...S, servings: 1.6 }), I('Chicken chop / pieces (2)', 'fried_chicken', { ...S, servings: 2 }),
    I('Chicken corn soup (bowl)', 'corn_soup', R), I('Bamboo special ice cream', 'ice_cream'), I('Fresh juice (glass)', 'fresh_juice'),
    I('Mint margarita', 'mint_lemonade')]),
  P('madina-nihari-haleem-rwp', 'Madina Nihari and Haleem House', C, 'Chandni Chowk flyover, Asghar Mall Scheme', 'https://snabb.pk/rawalpindi/satellite-town', [
    I('Beef nihari (plate)', 'nihari', S), I('Haleem (plate)', 'haleem', S), I('Naan', 'naan', R)], { check: true }),
  P('baoo-jee-murgh-pulao-rwp', 'Baoo Jee Murgh Pulao', C, 'St 11, B-Block, Asghar Mall Scheme, Chandni Chowk', 'https://snabb.pk/rawalpindi/satellite-town', [
    I('Murgh pulao (single)', 'chicken_pulao', R), I('Murgh pulao (full)', 'chicken_pulao', { ...R, servings: 1.6 }),
    I('Shami kabab', 'shami_kebab', R), I('Raita', 'raita')], { check: true }),
  P('yum-zone-rwp', 'Yum Zone', C, 'Pak Tower, Range Rd, Afzal Town', FP('yum-zone'), [
    I('Crown crust pizza (slice)', 'cheesy_pizza_slice', { ...R, servings: 1.2 }), I('Behari kabab pizza (slice)', 'cheesy_pizza_slice', R),
    I('Yum Zone special pizza (slice)', 'cheesy_pizza_slice', R), I('Malai boti pizza (slice)', 'cheesy_pizza_slice', R),
    I('Mighty zinger burger', 'mighty_zinger', R), I('Jalapeno zinger burger', 'zinger_burger', R), I('Yum Zone special wrap', 'chicken_wrap', R),
    I('Chicken cheese naan', 'cheese_naan', { ...R, servings: 1.1 }), I('Malai boti roll', 'paratha_roll', R), I('Jumbo zinger roll', 'paratha_roll', { ...R, servings: 1.3 }),
    I('Crunchy chicken pasta', 'creamy_pasta', R), I('Yum Zone loaded fries', 'loaded_fries', R)]),

  // ---------------- Shamsabad / Pindi Stadium food street, Murree Road ----------------
  P('habibi-rwp', 'Habibi Restaurant', C, 'Cricket Stadium Rd food street, Shamsabad; Army Food Court; Ring Road', W(2674235), [
    I('Chicken Shinwari karahi (per person)', 'chicken_karahi', { ...S, servings: 1.3 }),
    I('Mutton Shinwari karahi (half kg, ~2 people)', 'mutton_karahi', { ...S, servings: 2.25 }),
    I('Laham dumpukht platter (per person)', 'dampukht', { ...S, servings: 1.5 }),
    I('Habibi shahi BBQ platter (per person)', 'mixed_grill', S), I('Bar BQ batair (plate, 2 quail)', 'batair', S),
    I('Angara chicken (half)', 'chargha', { ...S, servings: 0.9 }), I('Chicken honey wings (16 pieces)', 'wings', { ...R, servings: 2.7 }),
    I('French fries', 'fries', R), I('Habibi special soup (bowl)', 'corn_soup', { ...R, servings: 1.3 }),
    I('Fish platter for 2 (per person)', 'fried_fish', { ...S, servings: 2 }), I('White mutton handi (per person)', 'white_karahi', { ...R, servings: 1.1 }),
    I('Madrasi chicken (per person)', 'chicken_qorma', { ...R, servings: 1.2 }), I('Jumbo prawns', 'prawn_tempura', { ...R, servings: 1.4 }),
    I('Nihari (plate)', 'nihari', S), I('Paye (plate)', 'paye', { ...S, servings: 1.5 }), I('Daal (katori)', 'daal_mash', R),
    I('Chicken biryani', 'chicken_biryani', R), I('Chicken chowmein', 'chow_mein', R)]),
  P('butt-karahi-shamsabad-rwp', 'Butt Karahi Tikka (Shamsabad)', C, '24 Food Street, Shamsabad; Saddar; Commercial Market', FP('butt-karahi'), [
    I('Makhni mutton karahi (half kg, ~2 people)', 'mutton_karahi', { ...S, servings: 2.4 }),
    I('Makhni mutton karahi (1 kg, ~4 people)', 'mutton_karahi', { ...S, servings: 4.8 }),
    I('Makhni chicken karahi (half, ~2 people)', 'chicken_karahi', { ...S, servings: 2.4 }),
    I('Makhni chicken karahi (full, ~4 people)', 'chicken_karahi', { ...S, servings: 4.8 }),
    I('Broiler chicken karahi (per person)', 'chicken_karahi', { ...S, servings: 1.5 }),
    I('Champ taka tak (plate)', 'mutton_chops', { ...S, servings: 4 }), // TODO dish: takatak
    I('Chicken seekh kabab (2)', 'seekh_kebab', { ...S, servings: 2 }), I('Mutton reshmi kabab (2)', 'reshmi_kebab', S),
    I('Chicken boti (one seekh)', 'chicken_boti', S), I('Sada pulao', 'zeera_rice', { ...R, servings: 1.3 }),
    I('Roti', 'tandoori_roti'), I('Roghni naan', 'roghni_naan', R)]),

  // ---------------- Westridge, Peshawar Road, Chaklala, Old Airport Road, Jinnah Park ----------------
  P('buddys-cafe-grill-rwp', "Buddy's Cafe & Grill", C, '166 Race Course Rd, Westridge II', FP('buddys-cafe-grill'), [
    I('Mushroom steak (chicken)', 'steak', { ...R, servings: 0.9 }), I('Mushroom steak (beef)', 'steak', R), I('Tarragon chicken steak', 'steak', { ...R, servings: 0.9 }),
    I('Molten lasagna', 'lasagna', R), I('Mushroom lasagna', 'lasagna', R), I('Penne arrabbiata', 'pasta_arrabbiata', R),
    I('Crunchy chicken burger', 'zinger_burger', R), I('Premium beef burger', 'beef_burger', R),
    I('Chicken malai boti (8 pieces)', 'malai_boti', R), I('Chicken seekh kebab (2)', 'seekh_kebab', { ...R, servings: 2 }),
    I('Mutton seekh kebab (2)', 'seekh_kebab', { ...R, servings: 2 }), I('Chicken achari boti (one seekh)', 'chicken_boti', R),
    I('Chicken makhni handi (per person)', 'butter_chicken', { ...R, servings: 1.2 }), I('Butter chicken', 'butter_chicken', { ...R, servings: 1.2 }),
    I('Chicken karahi (per person)', 'chicken_karahi', { ...R, servings: 1.2 }), I('Special milk tea (cup)', 'chai'),
    I('Pina colada', 'smoothie'), // TODO dish: pina colada mocktail
    I('Blue lagoon mocktail', 'mint_lemonade'), I('Mint margarita', 'mint_lemonade'),
    I('Fudge brownie with ice cream', 'brownie', { servings: 1.6 })]), // TODO dish: brownie sundae
  P('pizza-square-rwp', 'Pizza Square', C, 'Shop 23, Zaman Plaza, Westridge Bazar (opp. Jahaz Park)', 'https://www.foodpanda.pk/restaurant/s4ea/pizza-square', [
    I('Pizza (slice)', 'cheesy_pizza_slice', R), I('Medium pizza (whole, 6 slices)', 'cheesy_pizza_slice', { ...R, servings: 6 }),
    I('Pasta', 'creamy_pasta', R)], { check: true }),
  P('gk-restaurant-rwp', 'GK Restaurant', C, 'GK Plaza, Bostan Khan Rd, Chaklala Scheme 3', FP('gk-restaurant'), [
    I('Seekh kebab karahi (per person)', 'seekh_kebab', { ...S, servings: 3 }), // TODO dish: kebab karahi
    I('Chicken karahi (full, ~4 people)', 'chicken_karahi', { ...S, servings: 4.5 }), I('Chicken karahi (half, ~2 people)', 'chicken_karahi', { ...S, servings: 2.25 }),
    I('Mutton karahi, desi ghee (per person)', 'mutton_karahi', { ...S, servings: 1.5 }), I('Mutton karahi, butter (per person)', 'mutton_karahi', { ...S, servings: 1.5 }),
    I('Chicken handi (per person)', 'chicken_handi', { ...R, servings: 1.2 }), I('Chicken malai boti (8 pieces)', 'malai_boti', S),
    I('Chicken tikka (chest piece)', 'chicken_tikka_chest', S), I('Chicken tikka (leg piece)', 'chicken_tikka', S),
    I('Beef seekh kebab (2)', 'seekh_kebab', { ...S, servings: 2 }), I('Chicken kebab (2)', 'seekh_kebab', { ...S, servings: 2 }),
    I('Chicken biryani', 'chicken_biryani', R), I('Roghni naan', 'roghni_naan', R), I('Plain naan', 'naan', R), I('Roti', 'tandoori_roti'),
    I('Raita', 'raita'), I('Fresh salad', 'salad')]),
  P('jik-jik-rwp', 'Jik Jik Chinese Restaurant', C, 'Old Airport Rd (opp. Askari 10)', FP('jik-jik-chinese-restaurant'), [
    I('Jik Jik special chicken', 'chilli_chicken', { ...R, servings: 1.3 }), I('Chicken chilli dry with rice', 'chilli_chicken', { ...R, servings: 1.5 }),
    I('Jik Jik special chow mein (full)', 'chow_mein', { ...R, servings: 1.7 }), I('Chicken Manchurian with fried rice', 'manchurian', { ...R, servings: 1.6 }),
    I('Kung pao chicken with rice', 'chilli_chicken', { ...R, servings: 1.5 }), I('Sichuan chicken', 'chilli_chicken', R),
    I('Dragon chicken', 'chilli_chicken', R), I('Chicken garlic with rice', 'manchurian', { ...R, servings: 1.5 }),
    I('Chicken black pepper', 'chilli_chicken', R), I('Chicken spicy wings (6)', 'wings', R), I('Mushroom chow mein', 'chow_mein', R)],
  { extends: 'jik-jik-rwp-as' }),
  P('diva-rwp', 'Diva Restaurant', C, 'Jinnah Park, Airport Rd', FP('diva-restaurant'), [
    I('Chicken kastoori boti (one seekh)', 'chicken_boti', R), I('Chicken reshmi kebab (2)', 'reshmi_kebab', R),
    I('Mutton karahi (per person)', 'mutton_karahi', { ...R, servings: 1.2 }), I('Chicken achari handi (per person)', 'chicken_handi', { ...R, servings: 1.2 }),
    I('Chicken biryani', 'chicken_biryani', R), I('Chicken tarragon steak', 'steak', { ...R, servings: 0.9 }),
    I('Mushroom sizzler steak', 'steak', { ...R, servings: 1.05 }), I('French onion steak', 'steak', R),
    I('Diva special grilled chicken', 'grilled_chicken_meal', R), I('Chicken chilli dry', 'chilli_chicken', R), I('Kung pao chicken', 'chilli_chicken', R),
    I('Chicken chow mein', 'chow_mein', R), I('Diva family platter (serves 4), per person', 'mixed_grill', R),
    I('BBQ chicken platter (per person)', 'mixed_grill', { ...R, servings: 0.9 })], { extends: 'diva-isb2' }),

  // ---------------- Bahria Town Phases 4-8 ----------------
  P('ox-grill-bahria-rwp', 'Ox & Grill Steakhouse (Bahria Town)', C, 'Bahria Heights 2, Phase 6 / Phase 4, Bahria Town', FP('ox-grill-steakhouse'), [
    I('Ox & Grill special steak', 'steak', { ...R, servings: 1.1 }), I('Peppercorn steak', 'steak', R), I('Twin steak', 'steak', { ...R, servings: 1.4 }),
    I('Cowboy steak', 'steak', { ...R, servings: 1.2 }), I('Stuffed steak', 'steak', { ...R, servings: 1.2 }), I('French onion steak', 'steak', R),
    I('Jalapeno steak', 'steak', R), I('Moroccan chicken steak', 'steak', { ...R, servings: 0.9 }), I('Herb steak', 'steak', R),
    I('Decked steak', 'steak', { ...R, servings: 1.2 }), I('Dynamite prawns', 'dynamite_shrimp', R), I('Crunchy nachos', 'nachos', R),
    I('Chicken Caesar salad', 'caesar_salad', R), I('Tomato basil soup', 'tomato_soup', R), I('Stuffed chicken burger', 'zinger_burger', { ...R, servings: 1.2 }),
    I('Mushroom beef burger', 'beef_burger', R), I('Chicken Alfredo pasta', 'creamy_pasta', R), I('Beef chilli dry', 'chilli_chicken', R),
    I('Chicken Kyiv', 'chicken_parmesan', R), // TODO dish: chicken kiev
    I('Ox & Grill special platter (per person)', 'mixed_grill', R), I('Mint margarita', 'mint_lemonade'), I('Peach margarita', 'mint_lemonade'),
    I('Pina colada', 'smoothie'), // TODO dish: pina colada mocktail
    I('Sizzling brownie with ice cream', 'sundae', { servings: 1.1 })]),
  P('bull-steakhouse-rwp', 'Bull Steakhouse', C, 'Marina Commercial, 4 Corniche Rd, Bahria Town Phase 4', FP('bull-steakhouse'), [
    I('Bull Fire steak (beef)', 'steak', { ...R, servings: 1.1 }), I('New York steak', 'steak', { ...R, servings: 1.1 }), I('Hawaiian steak', 'steak', R),
    I('Tarragon chicken steak', 'steak', { ...R, servings: 0.9 }), I('Bull Fire chicken', 'grilled_chicken_meal', R),
    I('Captain Crunch chicken (crispy strips)', 'nuggets', { ...R, servings: 1.6 }), I('Chicken nachos', 'nachos', R),
    I('Mozzarella sticks (6)', 'mozzarella_sticks', R), I('Buffalo wings (6)', 'wings', R)]),
  P('sufrah-dine-rwp', 'Sufrah Dine', C, 'Food Street, Bahria Town Phase 7', FP('sufrah-dine'), [
    I('Chicken karahi (per person)', 'chicken_karahi', { ...R, servings: 1.2 }), I('White karahi (per person)', 'white_karahi', R),
    I('Mutton karahi (per person)', 'mutton_karahi', { ...R, servings: 1.2 }), I('Chicken malai boti (8 pieces)', 'malai_boti', R),
    I('Chicken cheese boti (8 pieces)', 'malai_boti', { ...R, servings: 1.15 }), I('Hyderabadi matka dum biryani', 'chicken_biryani', { ...R, servings: 1.1 }),
    I('Premium beef steak with mushroom sauce and mash', 'steak', { ...R, servings: 1.1 }), I('Chicken Alfredo pasta', 'creamy_pasta', R),
    I('Crispy buffalo wings (6)', 'wings', R), I('Chicken chow mein', 'chow_mein', R), I('Chicken Manchurian', 'manchurian', R),
    I('Shahi kheer', 'kheer'), I('Shahi tukray', 'shahi_tukra', { servings: 1.3 }), // TODO dish: shahi tukray
    I('Mint margarita', 'mint_lemonade')]),
  P('kallisto-rwp', 'Kallisto', C, 'Shaheen Chowk, Spring North, Bahria Town Phase 7', FP('kallisto'), [
    I('Chicken makhni handi (per person)', 'butter_chicken', { ...R, servings: 1.2 }), I('White chicken karahi (per person)', 'white_karahi', R),
    I('Chicken malai boti (8 pieces)', 'malai_boti', R), I('Reshmi seekh kabab (2)', 'reshmi_kebab', R), I('Mutton chops (4)', 'mutton_chops', { ...R, servings: 4 }),
    I('Kabuli pulao', 'kabuli_pulao', R), I('Tarragon chicken steak', 'steak', { ...R, servings: 0.9 }), I('Pepper corn beef steak', 'steak', R),
    I('Chicken spinach Milano', 'grilled_chicken_meal', R), I('Fajita de pollo', 'quesadilla', { ...R, servings: 0.9 }),
    I('Chicken Alfredo pasta', 'creamy_pasta', R), I('Jalapeno chicken panini', 'panini', R), I('Chicken cashew nut', 'chilli_chicken', { ...R, servings: 1.1 }),
    I('Chilli chilli bang bang chicken', 'chilli_chicken', R), I('Honey batter fried chicken', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R),
    I('Big Mouth beef burger', 'beef_burger', { ...R, servings: 1.2 }), I('Cheese fries', 'loaded_fries', { ...R, servings: 0.9 }),
    I('Mint margarita', 'mint_lemonade'), I('Chocolate lava cake', 'lava_cake'), I('Chocolate mousse', 'lava_cake', { servings: 0.9 })],
  { extends: 'kallisto-isb2' }),
  P('asian-wok-bahria-rwp', 'Asian Wok', C, 'Plot 15, Business Avenue, Bahria Hilltop (near Shaheen Chowk), Bahria Town Phase 7', FP('asian-wok'), [
    I('Asian Wok special soup (bowl)', 'corn_soup', { ...R, servings: 1.2 }), I('Hot & sour soup (bowl)', 'hot_sour_soup', R),
    I('Chicken corn soup (bowl)', 'corn_soup', R), I('Tom yum goong soup (bowl)', 'tom_yum', R), I('Dynamite prawns', 'dynamite_shrimp', R),
    I('Stuffed chillies (6)', 'pakora', { ...R, servings: 1.2 }), I('Chicken drumsticks (6)', 'wings', { ...R, servings: 1.3 }),
    I('Spring rolls & wontons (6)', 'dumplings', R), // TODO dish: spring rolls
    I('Szechuan chicken', 'chilli_chicken', R), I('Beef chilli dry', 'chilli_chicken', R), I('Chicken Manchurian', 'manchurian', R),
    I('Kung pao chicken', 'chilli_chicken', R), I('Black pepper chicken', 'chilli_chicken', R), I('Cashew nut chicken', 'chilli_chicken', { ...R, servings: 1.1 }),
    I('Crispy beef', 'manchurian', { ...R, servings: 1.1 }), I('Mongolian beef', 'chilli_chicken', R), I('Fiery beef', 'chilli_chicken', R),
    I('Prawn chilli dry', 'chilli_chicken', R), I('Fish in hot garlic sauce', 'manchurian', R), I('Sweet and sour fish', 'manchurian', R),
    I('Asian Wok special fried rice', 'egg_fried_rice', { ...R, servings: 1.1 }), I('Egg fried rice', 'egg_fried_rice', R), I('Garlic fried rice', 'egg_fried_rice', R),
    I('Chicken chow mein', 'chow_mein', R), I('Special Hakka noodles', 'chow_mein', R), I('California roll (8 pieces)', 'sushi_roll', R),
    I('Crunchy maki roll (8 pieces)', 'sushi_roll', { ...R, servings: 1.15 }), I('Chicken teriyaki with rice', 'teriyaki_chicken_rice', R),
    I('Mint margarita', 'mint_lemonade'), I('Chocolate molten lava cake', 'lava_cake'), I('Fried ice cream', 'ice_cream', { servings: 1.2 }), // TODO dish: fried ice cream
    I('Bread pudding', 'cake_slice', { servings: 1.5 })]), // TODO dish: bread pudding
  P('malangi-rwp', 'Malangi Restaurant', C, 'Rooftop, Domus Heights, Umar Block, Bahria Town Phase 8', FP('malangi-restaurant'), [
    I('Bara Dari platter (large BBQ and rice), per person', 'mixed_grill', { ...R, servings: 1.2 }),
    I('Mast Qalandar platter (medium mixed BBQ), per person', 'mixed_grill', R),
    I('Chicken malai handi (per person)', 'chicken_handi', { ...R, servings: 1.2 }), I('Chicken makhni handi (per person)', 'butter_chicken', { ...R, servings: 1.2 }),
    I('Shinwari mutton karahi (half kg, ~2 people)', 'mutton_karahi', { ...S, servings: 2.25 }), I('Mutton namkeen rosh (bowl)', 'mutton_rosh', R),
    I('Chicken seekh kabab (2)', 'seekh_kebab', { ...R, servings: 2 }), I('Chicken tikka boti (one seekh)', 'chicken_boti', R),
    I('Kabuli pulao', 'kabuli_pulao', R)], { check: true }),
  P('muhammad-din-nihari-rwp', 'Muhammad Din Nihari', C, 'Shop 77, Diamond Tower, Safari Villas 1, Bahria Town', 'https://foodpanda.pk/restaurant/c80q/muhammad-din-nihari', [
    I('Beef nihari (plate)', 'nihari', S), I('Nalli nihari (plate)', 'nihari', { ...S, servings: 1.3 }), I('Naan', 'naan', R)], { check: true }),
];
