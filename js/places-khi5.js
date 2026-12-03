// Karachi places, batch 5. Researched 3 Dec 2026 to fill gaps left by batches 1-4: Wanderlog Karachi list pages
// (restaurants, fine dining, lunch, dinner, romantic, cafes, desserts, cakes, bakeries, Asian, Chinese, Japanese, sushi,
// American, fast food, family, street food, vegetarian; places Google marks closed were left out), Zameen blog
// (theme restaurants, hi-tea, Japanese, Super Highway, DHA, iftar buffets, biryani, halwa puri, burgers, desi food),
// Dawn and Images (desi food guide, must-eat items, ice cream ranking, Mithai Gali, Brasserie, Mizu, Sukhumvit, Braci,
// K Pav), Arab News on Hussainabad, and Brandsynario lists (chai spots, new coffee shops, ice cream, burgers, bun kabab).
// Menu items are the dishes those pages name, filled out with the place's core menu where pages name few. Each item is
// a QK estimate from the closest dish model unless it has `official` values. Places marked `check` were weakly sourced
// (old article, blog-only list, few reviews or no address) or possibly closed.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true }, S = { style: 'shaadi', styleKnown: true };
const O = (kcal, protein, carbs, fat, source, url) => ({ kcal, protein, carbs, fat, source, url }); // eslint-disable-line no-unused-vars
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const CHECK = { check: true };
const K = 'Karachi';
const ZM = (slug) => `https://www.zameen.com/blog/${slug}.html`;
const DAWN_DESI = 'https://www.dawn.com/news/1140694/the-ultimate-guide-to-the-best-desi-food-in-karachi';
const IMG_MUST = 'https://images.dawn.com/news/1175767/10-must-have-food-items-in-karachi-according-to-a-die-hard-karachiite';
const IMG_ICE = 'https://images.dawn.com/news/1191900';
const BS_CHAI = 'https://www.brandsynario.com/lifestyle/food/best-chai-spots-in-karachi/';
const BS_COFFEE = 'https://www.brandsynario.com/lifestyle/food/7-new-coffee-shops-to-try-in-karachi-this-weekend/';
const BS_ICE = 'https://www.brandsynario.com/beat-the-heat-10-best-ice-cream-places-in-karachi-totally-worth-the-brain-freeze/';
const BS_BURGER = 'https://www.brandsynario.com/lifestyle/food/best-burgers-in-karachi/';
const BS_BURGER_UNDER = 'https://www.brandsynario.com/eight-underrated-burger-joints-in-karachi-you-need-to-try-asap/';
const BS_BUN = 'https://www.brandsynario.com/lifestyle/food/best-bun-kabab-in-karachi/';

export const KHI5_PLACES = [
  // ---------- Fine dining, hotel restaurants and newer openings ----------
  P('khi5-zeytin', 'Zeytin', K, 'Safa Residency, Shaheed-e-Millat Rd (MCHS)', W(3058182), [
    I('Adana kebab', 'seekh_kebab', R), I('Chicken shish (tawook)', 'shish_tawook', R), I('Mixed grill platter', 'mixed_grill', R),
    I('Hummus', 'hummus', R), I('Turkish pide', 'pide', R), I('Kunafa', 'kunafa', R)]),
  P('khi5-carnivore', 'The Carnivore', K, 'Khayaban-e-Shahbaz, DHA Phase 6', W(16096932), [
    I('Tenderloin steak', 'steak', R), I('Smoked BBQ chicken', 'roast_chicken', R), I('Lamb chops', 'mutton_chops', { ...R, servings: 3 }),
    I('Mashed potatoes', 'mashed_potatoes', R), I('Fries', 'fries', R)]),
  P('khi5-kabab-ji', 'Kabab-Ji Lebanese Restaurant (Mövenpick)', K, 'Mövenpick Hotel, Club Road', W(2671007), [
    I('Shish tawook', 'shish_tawook', R), I('Lamb kafta kebab', 'seekh_kebab', R), I('Hummus', 'hummus', R),
    I('Fattoush', 'fattoush', R), I('Mutabbal', 'mutabbal', R), I('Chicken shawarma plate', 'shawarma', { ...R, servings: 1.5 })]),
  P('khi5-tai-pan', 'Tai Pan (Pearl Continental)', K, 'PC Hotel, Club Road', W(3058185), [
    I('Chicken manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R), I('Hot and sour soup', 'hot_sour_soup', R),
    I('Beef chilli dry', 'chilli_chicken', R), I('Chicken chow mein', 'chow_mein', R)]),
  P('khi5-mapolos', 'Mapolo\'s', K, 'Bukhari Commercial, DHA Phase 6', W(13318987), [
    I('Grilled steak', 'steak', R), I('Creamy chicken pasta', 'creamy_pasta', R), I('Grilled chicken', 'grilled_chicken_meal', R),
    I('Caesar salad', 'caesar_salad', R), I('Lava cake', 'lava_cake', R)]),
  P('khi5-loco', 'Loco', K, '10th Commercial Lane, Zamzama, DHA Phase 5', W(3058159), [
    I('Tapas-style chicken skewers', 'chicken_boti', R), I('Fried calamari', 'fried_calamari', R), I('Beef sliders', 'beef_burger', { ...R, servings: 0.7 }),
    I('Creamy pasta', 'creamy_pasta', R), I('Mozzarella sticks', 'mozzarella_sticks', R)]),
  P('khi5-karachi-brasserie', 'Karachi Brasserie (Hotel Excelsior)', K, 'Hotel Excelsior, Sarwar Shaheed Rd, Saddar', 'https://www.dawn.com/news/1841366/epicurious-the-brasserie-experience', [
    I('Mediterranean salad', 'greek_salad', R), I('Beef steak sandwich', 'grilled_sandwich', { ...R, servings: 1.3 }),
    I('Parmesan crusted chicken', 'chicken_parmesan', R), I('Fettuccine alfredo', 'creamy_pasta', R), I('Trio of sliders', 'beef_burger', R),
    I('Tiramisu', 'tiramisu', R)]),
  P('khi5-mizu', 'Mizu', K, 'Koel Gallery, Clifton', 'https://images.dawn.com/news/1195158', [
    I('Thai green curry with rice', 'thai_green_curry', R), I('Sesame beef', 'chilli_chicken', R), I('Thai steamed fish', 'grilled_fish', R),
    I('Chicken lime coconut soup', 'tom_yum', R), I('Chicken pancakes with hoisin', 'bao', R)]),
  P('khi5-sukhumvit', 'Sukhumvit', K, 'DHA Phase 8', 'https://images.dawn.com/news/1195504', [
    I('Tom yum goong', 'tom_yum', R), I('Chicken krapao with rice', 'teriyaki_chicken_rice', R), I('Green curry with rice', 'thai_green_curry', R),
    I('Pad thai', 'pad_thai', R), I('Tamarind fish', 'grilled_fish', R), I('Mango sticky rice', 'kheer', R)]),
  P('khi5-braci', 'Braci', K, 'Karachi (five-table pizzeria)', 'https://images.dawn.com/news/1195497', [
    I('Margherita pizza (per slice)', 'pizza_slice', R), I('Pepperoni with hot honey (per slice)', 'pizza_slice', R),
    I('The Showstopper roast beef pizza (per slice)', 'cheesy_pizza_slice', R), I('Pesto gnocchi', 'creamy_pasta', R), I('Tiramisu', 'tiramisu', R)], CHECK),
  P('khi5-k-pav', 'K Pav', K, 'Bukhari Commercial, DHA Phase 6', 'https://images.dawn.com/news/1193825', [
    I('Butter chicken', 'butter_chicken', R), I('Daal makhani', 'daal_makhani', R), I('Chicken momos', 'dumplings', R),
    I('Masala dosa', 'masala_dosa', R), I('Pav bhaji', 'pav_bhaji', R), I('Corn bhajia chaat', 'samosa_chaat', R)]),
  P('khi5-sobremesa', 'Sobremesa', K, 'Bukhari Commercial, DHA Phase 6', ZM('ramadan-iftar-buffet-karachi'), [
    I('Grilled steak', 'steak', R), I('Grilled chicken', 'grilled_chicken_meal', R), I('Creamy pasta', 'creamy_pasta', R),
    I('Salad', 'salad', R), I('Mint lemonade', 'mint_lemonade')], CHECK),
  P('khi5-pranzo', 'Pranzo', K, 'Clifton Block 5 (near Bilawal Chowrangi)', ZM('ramadan-iftar-buffet-karachi'), [
    I('Tarragon steak', 'steak', R), I('Fish tikka', 'grilled_fish', R), I('Prawn tempura', 'prawn_tempura', R),
    I('Creamy pasta', 'creamy_pasta', R), I('Chicken karahi', 'chicken_karahi', R)], CHECK),
  P('khi5-royal-jasmine', 'Royal Jasmine', K, 'Karachi', ZM('best-hi-tea-karachi'), [
    I('Egg fried rice', 'egg_fried_rice', R), I('Sweet and sour chicken', 'manchurian', R), I('Chicken chow mein', 'chow_mein', R),
    I('Chapli kebab', 'chapli_kebab', R), I('Chicken shawarma', 'shawarma', R), I('Haleem', 'haleem', R)], CHECK),
  P('khi5-terrace-cafe', 'Terrace Café (Marriott)', K, 'Marriott Hotel, Abdullah Haroon Rd', ZM('best-hi-tea-karachi'), [
    I('Club sandwich', 'club_sandwich', R), I('Chicken patties', 'patties', R), I('Samosa', 'samosa', R),
    I('Pastry', 'pastry', R), I('Chai', 'chai')], CHECK),
  P('khi5-thyme', 'Thyme Restaurant', K, '5th Street, Ittehad Commercial, DHA Phase 6', ZM('restaurants-dha-karachi-timings-location'), [
    I('Grilled steak', 'steak', R), I('Grilled chicken', 'grilled_chicken_meal', R), I('Creamy pasta', 'creamy_pasta', R),
    I('Caesar salad', 'caesar_salad', R), I('Lava cake', 'lava_cake', R)], CHECK),
  P('khi5-cafe-zouk', 'Café Zouk', K, 'DHA', ZM('restaurants-dha-karachi-timings-location'), [
    I('Thai green curry with rice', 'thai_green_curry', R), I('Chicken noodles', 'chow_mein', R), I('Grilled chicken', 'grilled_chicken_meal', R),
    I('Steak', 'steak', R), I('Club sandwich', 'club_sandwich', R)], CHECK),
  P('khi5-ichiban', 'Ichiban Japanese Restaurant', K, 'Naval Academy Boat Club, Lalazar', W(10198258), [
    I('Chicken ramen', 'ramen', R), I('California roll (8 pcs)', 'sushi_roll', R), I('Prawn tempura', 'prawn_tempura', R),
    I('Teriyaki chicken with rice', 'teriyaki_chicken_rice', R), I('Miso soup', 'miso_soup', R)], CHECK),
  P('khi5-bonsai', 'Bonsai', K, 'Lane 9, Ittehad Commercial, DHA Phase 6 (also Tipu Sultan Rd)', ZM('top-7-japanese-restaurants-karachi'), [
    I('Beef teppanyaki with egg fried rice', 'teriyaki_chicken_rice', R), I('Sushi roll (8 pcs)', 'sushi_roll', R),
    I('Prawn tempura', 'prawn_tempura', R), I('Egg fried rice', 'egg_fried_rice', R), I('Miso soup', 'miso_soup', R)], CHECK),
  P('khi5-yu-shi', 'Yu Shi Restaurant', K, 'Star Gate Rd, Faisal Cantonment', W(16181639), [
    I('Chicken manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R), I('Chicken chow mein', 'chow_mein', R),
    I('Hot and sour soup', 'hot_sour_soup', R)], CHECK),
  P('khi5-soi', 'SOi Asian Bistro', K, 'Khayaban-e-Sehar, DHA Phase 6', W(10937308), [
    I('Thai red curry with rice', 'thai_green_curry', R), I('Pad thai', 'pad_thai', R), I('Chicken dumplings', 'dumplings', R),
    I('Dynamite shrimp', 'dynamite_shrimp', R), I('Apple pie with vanilla ice cream', 'pastry', { ...R, servings: 1.5 })]),
  P('khi5-yum-clifton', 'Yum Chinese & Thai', K, '33 E Street, Clifton Block 4 (also Dolmen Mall food court)', W(16323751), [
    I('Chicken manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R), I('Thai green curry with rice', 'thai_green_curry', R),
    I('Pad thai', 'pad_thai', R), I('Hot and sour soup', 'hot_sour_soup', R)]),
  P('khi5-meikong', 'Meikong', K, 'Nazim Street, North Nazimabad Block A', W(10883924), [
    I('Chicken manchurian', 'manchurian', R), I('Egg fried rice', 'egg_fried_rice', R), I('Chicken chow mein', 'chow_mein', R),
    I('Chicken corn soup', 'corn_soup', R), I('Chilli chicken dry', 'chilli_chicken', R)]),
  P('khi5-sizzlerz', 'Sizzlerz Café & Grill', K, 'Allama Shabbir Ahmed Usmani Rd, Gulshan-e-Iqbal Block 4', W(3058183), [
    I('Chicken sizzler', 'grilled_chicken_meal', { ...R, servings: 1.3 }), I('Beef steak sizzler', 'steak', R), I('Zinger burger', 'zinger_burger', R),
    I('Creamy pasta', 'creamy_pasta', R), I('Fries', 'fries', R)]),
  P('khi5-bait-ul-mandi', 'Bait ul Mandi', K, 'Shahrah-e-Marka-e-Haq, near Police Training Centre', W(10600580), [
    I('Chicken mandi', 'chicken_mandi', R), I('Lamb mandi', 'lamb_mandi', R), I('Hummus', 'hummus', R), I('Khubz', 'khubz', R)], CHECK),
  P('khi5-akbari-nihari', 'Akbari Nihari', K, 'Port Grand, East Wharf', W(10618423), [
    I('Darbari nihari', 'nihari', R), I('Naan', 'naan', R), I('Chicken karahi', 'chicken_karahi', R), I('Seekh kebab', 'seekh_kebab', R)], CHECK),

  // ---------- Theme, family and highway restaurants ----------
  P('khi5-junglee', 'Junglee', K, 'Zabi Arcade, SMCHS Block A', ZM('cafes-theme-restaurants-karachi'), [
    I('Beef burger', 'beef_burger', R), I('Chicken wrap', 'chicken_wrap', R), I('Creamy pasta', 'creamy_pasta', R),
    I('Steak', 'steak', R), I('Chicken manchurian', 'manchurian', R), I('Fries', 'fries', R)], CHECK),
  P('khi5-cave-restaurant', 'Cave Restaurant', K, 'Carnival Area, Bahria Town Karachi', ZM('cafes-theme-restaurants-karachi'), [
    I('Chicken karahi', 'chicken_karahi', R), I('BBQ platter', 'mixed_grill', R), I('Zinger burger', 'zinger_burger', R),
    I('Milkshake', 'milkshake', R)], CHECK),
  P('khi5-cricket-club-cafe', 'The Cricket Club Café', K, 'Karachi', ZM('cafes-theme-restaurants-karachi'), [
    I('Beef burger', 'beef_burger', R), I('Crispy chicken burger', 'zinger_burger', R), I('Fries', 'fries', R), I('Milkshake', 'milkshake', R)], CHECK),
  P('khi5-shaheen-shinwari', 'Shaheen Shinwari Restaurant', K, 'Super Highway', ZM('best-restaurants-super-highway-karachi'), [
    I('Mutton Shinwari karahi', 'mutton_karahi', S), I('Sobat (bread soaked in mutton gravy)', 'mutton_qorma', { ...S, servings: 1.3 }),
    I('Mutton dumpukht', 'dampukht', S), I('Kabuli pulao', 'kabuli_pulao', S), I('Naan', 'naan', S)]),
  P('khi5-metro-highway', 'Metro Highway Restaurant', K, 'Super Highway', ZM('best-restaurants-super-highway-karachi'), [
    I('Chicken Balochi tikka karahi', 'chicken_karahi', S), I('Mutton karahi', 'mutton_karahi', S), I('Chicken bhatti Arabi', 'chicken_tikka', S),
    I('Chicken corn soup', 'corn_soup', S), I('Naan', 'naan', S)], CHECK),
  P('khi5-highway-grill', 'Highway Grill Restaurant', K, 'Super Highway', ZM('best-restaurants-super-highway-karachi'), [
    I('Charcoal chicken tikka', 'chicken_tikka', S), I('Seekh kebab', 'seekh_kebab', S), I('Chicken karahi', 'chicken_karahi', S),
    I('Naan', 'naan', S)], CHECK),
  P('khi5-zaoq', 'Zaoq Restaurant', K, 'Dolmen Mall, Clifton Block 4', ZM('best-halwa-puri-karachi'), [
    I('Halwa puri platter', 'halwa_puri', S), I('Cholay', 'cholay', S), I('Aloo sabzi', 'aloo_sabzi', S), I('Chai', 'chai')], CHECK),
  P('khi5-biryani-of-the-seas', 'Biryani of the Seas', K, 'Karachi', ZM('restaurants-best-biryani-karachi'), [
    I('Chicken biryani', 'chicken_biryani', S), I('Beef biryani', 'mutton_biryani', S), I('Raita', 'raita')], CHECK),

  // ---------- Desi classics: kebab, karahi, rolls, Boat Basin, Hussainabad, Dhoraji ----------
  P('khi5-delhi-kebabish', 'Delhi Kebabish', K, 'Karachi', DAWN_DESI, [
    I('Malai boti', 'malai_boti', S), I('Seekh kebab', 'seekh_kebab', S), I('Chicken tikka', 'chicken_tikka', S), I('Paratha', 'paratha', S)], CHECK),
  P('khi5-roll-inn', 'Roll Inn', K, 'Boat Basin, Clifton Block 5', DAWN_DESI, [
    I('Chicken chutney paratha roll', 'paratha_roll', S), I('Beef behari roll', 'paratha_roll', { ...S, servings: 1.1 }),
    I('Chicken mayo roll', 'paratha_roll', S)], CHECK),
  P('khi5-flamingo', 'Flamingo', K, 'Boat Basin, Clifton Block 5', DAWN_DESI, [
    I('Chana chaat', 'chana_chaat', S), I('Dahi bhalla', 'dahi_bhalla', S), I('Samosa chaat', 'samosa_chaat', S), I('Gol gappay', 'gol_gappay', S)], CHECK),
  P('khi5-chullu-kabab-sistani', 'Chullu Kabab Sistani', K, 'Boat Basin, Clifton Block 5', ZM('10-desi-restaurants-karachi'), [
    I('Chullu kebab with rice', 'koobideh_kebab', S), I('Chelo rice', 'chelo_rice', S), I('Chicken tikka', 'chicken_tikka', S)], CHECK),
  P('khi5-memoni-khausa', 'Special Memoni Curry Khausa', K, 'Dhoraji, near Rangoonwala Hall', ZM('10-desi-restaurants-karachi'), [
    I('Beef khausa (noodles in coconut curry)', 'ramen', { ...S, servings: 1.2 }), I('Chicken khausa', 'ramen', S)], CHECK),
  P('khi5-haji-adnan-bun-kabab', 'Haji Adnan Bun Kabab', K, 'Near Aram Bagh / Burns Road', BS_BUN, [
    I('Daal anda bun kabab', 'bun_kebab', S), I('Double egg bun kabab', 'bun_kebab', { ...S, servings: 1.2 }), I('Chai', 'chai')], CHECK),
  P('khi5-ishaq-bun-kabab', 'Ishaq Bun Kabab', K, 'Near Fresco Chowk, Burns Road', BS_BUN, [
    I('Aloo daal mix bun kabab', 'bun_kebab', S), I('Anda bun kabab', 'bun_kebab', S)], CHECK),
  P('khi5-house-of-bun-kabab', 'House of Bun Kabab', K, 'Commercial Area, DHA Phase 4', BS_BUN, [
    I('Shami anda bun kabab', 'anda_shami_burger', S), I('Fries', 'fries', S), I('Chai', 'chai')], CHECK),
  P('khi5-charming-bun-kabab', 'Charming Bun Kabab', K, 'Alamgir Rd, Bahadurabad', BS_BUN, [
    I('Cheese beef bun kabab', 'bun_kebab', { ...S, servings: 1.3 }), I('Anda bun kabab', 'bun_kebab', S)], CHECK),
  P('khi5-shafiq-bhai-burger', 'Shafiq Bhai Burger', K, 'Nazimabad Block 1', BS_BUN, [
    I('Omelette beef bun kabab', 'anda_shami_burger', S), I('Chai', 'chai')], CHECK),
  P('khi5-super-quality-burger', 'Super Quality Burger', K, 'Federal B Area Block 17', BS_BUN, [
    I('Double egg bun kabab', 'anda_shami_burger', { ...S, servings: 1.2 }), I('Anda bun kabab', 'bun_kebab', S)], CHECK),
  P('khi5-bapu-burger', 'Bapu Burger', K, 'Nazimabad Block 3', BS_BUN, [
    I('Double patty aloo-daal bun kabab', 'bun_kebab', { ...S, servings: 1.5 }), I('Anda bun kabab', 'bun_kebab', S)], CHECK),
  P('khi5-yousuf-burger', 'Yousuf Burger', K, 'Kathiawar Society Block 7', BS_BUN, [
    I('Shami kabab bun', 'anda_shami_burger', S), I('Anda bun kabab', 'bun_kebab', S)], CHECK),
  P('khi5-manpasand-food-valley', 'Manpasand Food Valley', K, 'Maskan Chowrangi, Gulshan-e-Iqbal', BS_BUN, [
    I('Chapli anda burger', 'chapli_kebab', { ...S, servings: 1.2 }), I('Bun kabab', 'bun_kebab', S), I('Chai', 'chai')], CHECK),

  // ---------- Chai and paratha ----------
  P('khi5-jaanu-chaiwala', 'Jaanu Chaiwala', K, 'Commercial Area, DHA Phase 1', W(10937307), [
    I('Nutella paratha', 'paratha', { ...S, servings: 1.4 }), I('Doodh patti chai', 'chai'), I('Anda paratha', 'anda_paratha', S),
    I('Chicken cheese paratha', 'aloo_paratha', S)]),
  P('khi5-cafe-iranian', 'Cafe Iranian', K, 'Saddar', BS_CHAI, [
    I('Irani chai', 'chai'), I('Bun maska', 'bun_maska'), I('Omelette', 'omelette', S)], CHECK),
  P('khi5-cafe-karam-khan', 'Cafe Karam Khan', K, 'Wellington Street, Saddar', BS_CHAI, [
    I('Elaichi doodh patti', 'chai'), I('Chicken cheese paratha', 'aloo_paratha', S), I('Bori kabab', 'seekh_kebab', S)], CHECK),
  P('khi5-cafe-piyala', 'Cafe Piyala', K, 'Gulshan-e-Waseem Sector 16-A (near Peoples Colony)', BS_CHAI, [
    I('Piyala doodh patti', 'chai'), I('Badam pista chai', 'chai', { servings: 1.2 }), I('Chicken cheese paratha', 'aloo_paratha', S)], CHECK),
  P('khi5-pakistan-chaoni-chai', 'Pakistan Chaoni Chai', K, 'Malir Cantonment', BS_CHAI, [
    I('Kadak doodh patti', 'chai'), I('Gur chai', 'chai'), I('Anda paratha', 'anda_paratha', S)], CHECK),
  P('khi5-chai-shai', 'Chai Shai', K, 'Zulfiqar Commercial, DHA Phase 8', BS_CHAI, [
    I('Karak doodh patti', 'karak_chai'), I('Nutella paratha', 'paratha', { ...S, servings: 1.4 }), I('Pizza paratha', 'aloo_paratha', { ...S, servings: 1.2 })], CHECK),
  P('khi5-chai-chatt', 'Chai Chatt', K, 'PECHS', BS_CHAI, [
    I('Matka chai', 'chai'), I('Zafrani chai', 'chai'), I('Chicken chutney paratha roll', 'paratha_roll', S)], CHECK),
  P('khi5-chai-deewari', 'Chai Deewari', K, 'Gulshan-e-Iqbal Block 9', BS_CHAI, [
    I('Doodh patti', 'chai'), I('Malai chai', 'chai', { servings: 1.2 }), I('BBQ cheese paratha', 'aloo_paratha', { ...S, servings: 1.2 })], CHECK),
  P('khi5-cha-the-dhaba', 'Cha the Dhaba', K, 'KDA Scheme Block 4, Gulshan-e-Iqbal', BS_CHAI, [
    I('Elaichi doodh patti', 'chai'), I('Kashmiri chai', 'chai'), I('Garlic mayo paratha', 'paratha', { ...S, servings: 1.2 })], CHECK),
  P('khi5-cafe-saba', 'Cafe Saba', K, 'Saba Commercial, DHA Phase 5', BS_CHAI, [
    I('Saba special chai', 'chai'), I('Zafrani chai', 'chai'), I('Saba paratha', 'paratha', S), I('Anda paratha', 'anda_paratha', S)], CHECK),
  P('khi5-my-chai', 'My Chai', K, 'Gulistan-e-Jauhar Block 18', BS_CHAI, [
    I('Dum chai', 'chai'), I('Caramel chai', 'chai', { servings: 1.2 }), I('Chicken cheese paratha', 'aloo_paratha', S)], CHECK),
  P('khi5-bamboo-lounge', 'Bamboo Lounge', K, 'North Nazimabad Block H', BS_CHAI, [
    I('Pistachio tea', 'chai'), I('Sulemani kehwa', 'kehwa'), I('Paratha', 'paratha', S)], CHECK),

  // ---------- Coffee shops, bakeries and cafés ----------
  P('khi5-paul', 'PAUL Bakery & Café', K, 'Khayaban-e-Shahbaz, DHA Phase 6', W(7825386), [
    I('Croissant', 'croissant', R), I('Omelette with bread', 'omelette', R), I('French toast', 'french_toast', R),
    I('Club sandwich', 'club_sandwich', R), I('Cappuccino', 'cappuccino', R), I('Tart / pastry', 'pastry', R)]),
  P('khi5-karamel', 'Karamel', K, '10th Commercial Lane, Zamzama, DHA Phase 5', W(11140670), [
    I('Giant cookie', 'chocolate_chip_cookie', { ...R, servings: 2 }), I('Brownie', 'brownie', R), I('Cake slice', 'cake_slice', R), I('Latte', 'latte', R)]),
  P('khi5-bombay-bakery', 'Bombay Bakery', K, 'Gulshan-e-Iqbal Block 11', W(11140661), [
    I('Coffee cake (slice)', 'cake_slice', S), I('Walnut cake (slice)', 'cake_slice', S), I('Cake rusk', 'cake_rusk', S)], CHECK),
  P('khi5-corti-cafe', 'Corti Cafe', K, 'PECHS Block 2', BS_COFFEE, [
    I('Iced hazelnut latte', 'iced_latte', R), I('Cappuccino', 'cappuccino', R), I('Croissant', 'croissant', R)], CHECK),
  P('khi5-dopamine-cafe', 'Dopamine Cafe', K, 'Sindhi Muslim Society Block A', BS_COFFEE, [
    I('Caramel macchiato', 'caramel_macchiato', R), I('Pistachio croissant', 'croissant', { ...R, servings: 1.3 }), I('Latte', 'latte', R)], CHECK),
  P('khi5-artisan-coffee', 'Artisan Coffee (Roaster)', K, 'Jinnah Housing Society / PECHS', BS_COFFEE, [
    I('Mocha latte', 'mocha', R), I('Spanish latte', 'spanish_latte', R), I('Americano', 'americano')], CHECK),
  P('khi5-oro-coffee', 'Oro Coffee', K, 'DHA Phase 8', BS_COFFEE, [
    I('French toast latte', 'latte', { ...R, servings: 1.2 }), I('Iced latte', 'iced_latte', R), I('Croissant', 'croissant', R)], CHECK),
  P('khi5-loop-coffee', 'Loop Coffee', K, 'Bukhari Commercial, DHA Phase 6 / Phase 8', BS_COFFEE, [
    I('Loop latte', 'latte', R), I('Iced latte', 'iced_latte', R), I('Cookie', 'chocolate_chip_cookie', R)], CHECK),
  P('khi5-third-culture', 'Third Culture', K, '26th Street, Clifton Block 4', BS_COFFEE, [
    I('Iced matcha', 'matcha_latte', R), I('Flat white', 'flat_white', R), I('Croissant', 'croissant', R)], CHECK),

  // ---------- Ice cream, gelato, mithai ----------
  P('khi5-gelato-affair', 'Gelato Affair', K, 'KDA Scheme 1 (also DHA, Dolmen Mall, Tariq Road)', W(10837441), [
    I('Dare Devil chocolate cake with ice cream', 'lava_cake', { ...R, servings: 1.3 }), I('Gelato (2 scoops)', 'ice_cream', R),
    I('Tiramisu cake', 'tiramisu', R)]),
  P('khi5-cosmopolitan', 'Cosmopolitan', K, 'Dolmen Mall Clifton (also Sea View)', IMG_ICE, [
    I('Ferrero Rocher ice cream (2 scoops)', 'ice_cream', { ...R, servings: 1.1 }), I('Salted caramel ice cream (2 scoops)', 'ice_cream', R),
    I('Waffle', 'waffles', R), I('Sundae', 'sundae', R)]),
  P('khi5-scream', 'Scream', K, 'DHA (also Gulshan and Shaheed-e-Millat)', IMG_ICE, [
    I('Nitrogen ice cream cup', 'ice_cream', R), I('Strawberry cheesecake ice cream', 'ice_cream', { ...R, servings: 1.2 })]),
  P('khi5-creamello', 'Creamello', K, 'Gulshan, Clifton and DHA', BS_ICE, [
    I('Creamello Crunch gelato (2 scoops)', 'ice_cream', R), I('Mango gelato (2 scoops)', 'ice_cream', R), I('Sundae', 'sundae', R)], CHECK),
  P('khi5-helados', 'Helados', K, 'Burns Road', BS_ICE, [
    I('Pistachio ice cream (2 scoops)', 'ice_cream', S), I('Mango ice cream (2 scoops)', 'ice_cream', S)], CHECK),
  P('khi5-azeem-sweets', 'Azeem Sweets and Rabri House', K, 'Mithai Gali, Liaquatabad', 'https://www.dawn.com/news/1901680', [
    I('Gulab jamun (2 pcs)', 'gulab_jamun', S), I('Chumchum', 'mithai', S), I('Barfi', 'mithai', S), I('Motichoor laddoo', 'laddu', S),
    I('Kalakand', 'mithai', S), I('Rabri', 'rabri', S)]),

  // ---------- Burgers and pizza ----------
  P('khi5-the-sauce', 'The Sauce Burger Café', K, 'Karachi', ZM('7-places-serve-best-burgers-karachi'), [
    I('Melt Town beef burger', 'beef_burger', R), I('Kicker chicken burger', 'zinger_burger', R), I('Rockstar burger', 'beef_burger', { ...R, servings: 1.2 }),
    I('Fries', 'fries', R)], CHECK),
  P('khi5-jucy-lucy', 'Jucy Lucy', K, 'DHA', ZM('restaurants-dha-karachi-timings-location'), [
    I('Jucy Lucy cheese-stuffed beef burger', 'beef_burger', { ...R, servings: 1.2 }), I('JL Slot Dog', 'hot_dog', { ...R, servings: 1.3 }),
    I('Cheese fries', 'loaded_fries', R), I('Trio of mini burgers', 'beef_burger', R), I('Soft serve', 'ice_cream', R)], CHECK),
  P('khi5-lazy-boys', 'Lazy Boys', K, 'Khayaban-e-Bukhari, DHA Phase 6', BS_BURGER, [
    I('Classic smash burger', 'beef_burger', R), I('Double smash burger', 'beef_burger', { ...R, servings: 1.5 }), I('Fries', 'fries', R)]),
  P('khi5-no-lies-fries', 'No Lies Fries', K, 'Nishat Commercial, DHA Phase 6', BS_BURGER, [
    I('The True Smoke burger', 'beef_burger', R), I('Loaded fries', 'loaded_fries', R), I('Fries', 'fries', R)], CHECK),
  P('khi5-simpl-burgers', 'Simpl Burgers', K, 'Zulfiqar / Al-Murtaza Commercial, DHA Phase 8', BS_BURGER, [
    I('Double smash patty burger', 'beef_burger', { ...R, servings: 1.5 }), I('Fries', 'fries', R)], CHECK),
  P('khi5-2-guys-1-grill', '2 Guys 1 Grill', K, 'Bukhari Commercial, DHA Phase 6', BS_BURGER, [
    I('Donut burger', 'beef_burger', { ...R, servings: 1.5 }), I('Beef burger', 'beef_burger', R), I('Fries', 'fries', R)], CHECK),
  P('khi5-burger-lo', 'Burger Lo', K, 'DHA and Bahadurabad', BS_BURGER, [
    I('Hulk burger', 'beef_burger', { ...R, servings: 1.3 }), I('Crispy chicken burger', 'zinger_burger', R), I('Fries', 'fries', R)], CHECK),
  P('khi5-burger-boss', 'Burger Boss', K, 'Ocean Mall, North Nazimabad and Gulistan-e-Jauhar', BS_BURGER, [
    I('OG pepper jack burger', 'beef_burger', R), I('Crispy chicken burger', 'zinger_burger', R), I('Fries', 'fries', R)], CHECK),
  P('khi5-fatman', 'FatMan', K, 'Near Greenwich University, DHA', BS_BURGER, [
    I('Oklahoma smash burger', 'beef_burger', { ...R, servings: 1.2 }), I('Fries', 'fries', R)], CHECK),
  P('khi5-chick-magnet', 'Chick Magnet', K, 'Khayaban-e-Sehar, DHA Phase 6', BS_BURGER_UNDER, [
    I('Fiery grilled chicken burger', 'chicken_burger', R), I('Crispy chicken burger', 'zinger_burger', R), I('Fries', 'fries', R)], CHECK),
  P('khi5-road-house-kitchen', 'Road House Kitchen', K, 'North Nazimabad Block C', BS_BURGER_UNDER, [
    I('Special Beast quad-patty burger', 'beef_burger', { ...R, servings: 3 }), I('Beef burger', 'beef_burger', R), I('Fries', 'fries', R)], CHECK),
  P('khi5-burger-n-barrel', 'Burger n Barrel', K, 'Gulshan-e-Iqbal Block 7', BS_BURGER_UNDER, [
    I('Holy Chuck beef burger', 'beef_burger', R), I('Chick n Cheddar burger', 'chicken_burger', R), I('Fries', 'fries', R)], CHECK),
  P('khi5-pizza-point', 'Pizza Point', K, 'Multiple branches (Shahra-e-Faisal, Gulshan, PECHS, Saddar)', 'https://www.brecorder.com/news/amp/4458038', [
    I('Chicken tikka pizza (per slice)', 'pizza_slice', R), I('Chicken fajita pizza (per slice)', 'cheesy_pizza_slice', R),
    I('Garlic bread', 'garlic_bread', R), I('Wings', 'wings', R)], CHECK),
];
