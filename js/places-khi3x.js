// Karachi high-end cafés, specialty coffee places and upscale restaurants (round 3), researched Dec 2026 from Dawn
// Images restaurant reviews (2017-2026), Express Tribune, Business Recorder, Brandsynario café and Japanese-restaurant
// round-ups, the Love at First Table fine-dining guide (Feb 2025), Zameen's brunch guide, Wanderlog place pages (the
// Google reviews they quote), foodpanda listing snippets (menu item names only) and the official dining pages of
// Avari Towers, Mövenpick Karachi and the Karachi Marriott. Menu items are dishes these sources actually name. None of
// these places publishes nutrition figures, so every item is a QK estimate from the closest dish model. Drinks are a
// regular cup with full-cream milk unless the name says otherwise. Places marked `check` were weakly sourced (older
// reviews, few named dishes, buffet menus that change, or a current status we could not confirm).
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const DAWN = (id) => `https://images.dawn.com/news/${id}`;
const MOV = (slug) => `https://movenpick.accor.com/en/asia/pakistan/karachi/hotel-karachi/restaurants/${slug}.html`;
const AVARI = 'https://avari.com/avari-towers-karachi/restaurants-dining-karachi/';
const FINE = 'https://loveatfirsttable.substack.com/p/a-fine-dining-restaurant-guide-karachi';
const BS_COFFEE = 'https://www.brandsynario.com/lifestyle/food/7-new-coffee-shops-to-try-in-karachi-this-weekend/';
const BS_MATCHA = 'https://www.brandsynario.com/lifestyle/heres-where-you-can-sip-the-best-matcha-in-karachi/';
const BS_JAPAN = 'https://www.brandsynario.com/lifestyle/food/best-japanese-restaurants-in-karachi-2026/';

export const KHI3X_PLACES = [
  // ================= CAFÉS, BAKERY-CAFÉS AND SPECIALTY COFFEE =================

  // ---------------- Clifton ----------------
  P('colette-khi3', 'Colette', 'Karachi', 'C-31, E Street, Block 4, Clifton', W(5730525), [
    I('Creamy Tuscan wild mushroom soup', 'cream_soup', R), I('Herbed chicken with Dijon mushroom sauce', 'grilled_chicken_meal', R),
    I('Thai chilli lime snapper', 'grilled_fish', R), I('Ricotta dip (starter)', 'labneh', R), I('Tuscan pasta', 'creamy_pasta', R),
    I('Korean chicken bowl', 'teriyaki_chicken_rice', R), I('Beef wasabi sandwich', 'grilled_sandwich', { ...R, servings: 1.2 }),
    I('Nutella latte (regular)', 'mocha', R)]),
  P('marcels-khi3', "Marcel's", 'Karachi', 'World Trade Centre, Khayaban-e-Roomi, Block 5, Clifton', DAWN(1180044), [
    I('Almond croissant', 'croissant', { ...R, servings: 1.5 }), I('Chocolate croissant', 'croissant', { ...R, servings: 1.3 }),
    I('Angus burger', 'beef_burger', { ...R, servings: 1.2 }), I('Red snapper with pesto', 'grilled_fish', R),
    I('Seafood linguine', 'creamy_pasta', R), I('Smoked wings', 'wings', R), I('New York cheesecake', 'cheesecake', R),
    I('Macarons (3)', 'macarons', R), I('Iced vanilla latte (regular)', 'iced_latte', { ...R, servings: 1.1 }),
    I('Salted caramel frappe', 'frappuccino', R)], { check: true }),
  P('coco-9-khi3', 'Coco 9 Café', 'Karachi', 'Clifton', 'https://food.tribune.com.pk/en/blog/our-guide-to-breakfast-brunch', [
    I('Croissant with jam and clotted cream', 'croissant', { ...R, servings: 1.6 }), I('Japanese pancakes', 'pancakes', R),
    I('French toast', 'french_toast', R), I('Club sandwich', 'club_sandwich', R), I('Chipotle chicken sandwich', 'grilled_sandwich', R),
    I('Bao bun trio (chicken)', 'bao', { ...R, servings: 1.5 })], { check: true }),
  P('third-culture-khi3', 'Third Culture Coffee', 'Karachi', '26th Street, Block 4, Clifton', BS_COFFEE, [
    I('Iced Matcha Kyoto', 'matcha_latte', R), I('Iced matcha vanilla', 'matcha_latte', { ...R, servings: 1.1 }),
    I('Iced peach matcha', 'matcha_latte', { ...R, servings: 1.1 }), I('Latte (regular)', 'latte', R),
    I('Coffee bun', 'cinnamon_roll', { ...R, servings: 0.8 })], { check: true }),

  // ---------------- Zamzama, Khayaban-e-Sehar and DHA Phase 5 ----------------
  P('test-kitchen-okra-khi3', 'Test Kitchen by Okra', 'Karachi', 'Zamzama, DHA Phase 5', 'https://magtheweekly.com/detail/6385-testkitchen-by-okra', [
    I('Butter croissant', 'croissant', R), I('Creamy chicken Danish', 'croissant', { ...R, servings: 1.5 }),
    I('Shaved beef mini baguette with pickles', 'sub_6', R),
    I('Steak on sourdough with caramelised onions and blue cheese', 'grilled_sandwich', { ...R, servings: 1.4 }),
    I('Portuguese custard tart', 'pastry', { ...R, servings: 0.8 }), I('Gooey brownie', 'brownie', R)], { check: true }),
  P('vintage-khi3', 'Vintage Bakeshop & Café', 'Karachi', 'Main Khayaban-e-Sehar, DHA', 'https://dawn.com/news/1125492/vintage-bakeshop-cafe-a-classic-cafe-with-a-modern-menu', [
    I('Lotus Drama French toast', 'french_toast', { ...R, servings: 1.3 }), I('The Very Berry bowl', 'granola_yogurt', R),
    I('Full English breakfast', 'english_breakfast', R), I('Chicken and waffles', 'waffles', { ...R, servings: 1.7 }),
    I('Shakshuka', 'shakshuka', R), I('Mars & butterscotch cheesecake (slice)', 'cheesecake', R),
    I('Red velvet cake (slice)', 'cake_slice', { ...R, servings: 1.3 }), I('Mochachino', 'mocha', R)], { check: true }),

  // ---------------- DHA Phase 6: Shahbaz, Bukhari, Ittehad, Seher ----------------
  P('paul-bakery-khi3', 'Paul Bakery & Café', 'Karachi', '17-C, Commercial Lane 6, Shahbaz Commercial, DHA Phase 6', W(7825386), [
    I('Omelette', 'omelette', R), I('French toast', 'french_toast', R), I('Stuffed French toast', 'french_toast', { ...R, servings: 1.3 }),
    I('Steak and eggs sandwich', 'grilled_sandwich', { ...R, servings: 1.3 }), I('Penne arrabbiata', 'pasta_arrabbiata', R),
    I('Sourdough toast (2 slices)', 'bread_slice', { ...R, servings: 2 }), I('Seasonal fruit tart', 'pastry', R),
    I('San Sebastian cheesecake', 'cheesecake', { ...R, servings: 1.1 }), I('Latte (regular)', 'latte', R)]),
  P('pomo-khi3', 'POMO Neapolitan Pizzeria', 'Karachi', '44-C, Lane 4, Shahbaz Commercial, DHA Phase 6', W(2924491), [
    I('Scrambled eggs (breakfast)', 'scrambled_eggs', R), I('Ricotta pancakes', 'pancakes', R), I('Beignet', 'donut', R),
    I('Neapolitan pizza, build your own (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Meatball pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }), I('Chicken strips', 'nuggets', R),
    I('Panini', 'panini', R), I('Cannoli', 'pastry', R)]),
  P('evergreen-khi3', 'Evergreen Cafe', 'Karachi', '45-C, Khayaban-e-Seher, DHA Phase 6', W(2847409), [
    I('Mango Greek yogurt bowl', 'granola_yogurt', R), I("Caesar's pizza (2 slices)", 'pizza_slice', { ...R, servings: 2 }),
    I('Steak and cheese omelette', 'omelette', { ...R, servings: 1.4 }), I('4 cheese omelette', 'omelette', { ...R, servings: 1.3 }),
    I('Oatmeal pancakes', 'pancakes', R), I('Grilled filet mignon with brown butter sauce', 'steak', R)]),
  P('springs-cafe-khi3', 'Springs Cafe', 'Karachi', 'Springs Mart, Bukhari Commercial, DHA Phase 6', W(10700104), [
    I('Cajun pasta', 'creamy_pasta', R), I('Roast beef sandwich', 'grilled_sandwich', R), I('Alfredo pasta', 'creamy_pasta', { ...R, servings: 1.1 }),
    I('Mexican burger', 'beef_burger', R), I('FizUp (fizzy lemon cooler)', 'mint_lemonade', R)], { check: true }),
  P('matcha-tea-house-khi3', 'Matcha Tea House', 'Karachi', 'Bukhari Commercial, DHA Phase 6', BS_MATCHA, [
    I('Uji matcha iced latte (regular)', 'matcha_latte', R), I('Hot matcha soda', 'iced_tea', R), I('Matcha milkshake', 'milkshake', R),
    I('Matcha lemonade', 'mint_lemonade', R), I('Matcha soft serve', 'ice_cream', R)], { check: true }),

  // ---------------- DHA Phase 4 and Phase 8 ----------------
  P('khudee-khi3', 'KHUDEE Bakery & Café by KVTC', 'Karachi', 'Plot 10, Commercial Avenue, DHA Phase 4', W(13143993), [
    I('Savoury Danish pastry', 'croissant', { ...R, servings: 1.4 }), I('Cinnamon roll', 'cinnamon_roll', R),
    I('Chocolate-orange cake (slice)', 'cake_slice', { ...R, servings: 1.2 }), I('Carrot cake (slice)', 'cake_slice', { ...R, servings: 1.2 }),
    I('Asian chicken bowl', 'teriyaki_chicken_rice', R), I('Chipotle beef bowl', 'burrito', R),
    I('Beef steak sandwich', 'grilled_sandwich', { ...R, servings: 1.3 }), I('Signature hot dog', 'hot_dog', R),
    I('Ramen bowl', 'ramen', R), I('Pistachio tres leches', 'cake_slice', { ...R, servings: 1.5 })]),
  P('sync-cafe-khi3', 'Sync Café', 'Karachi', 'Andalusian Banquets, by Korangi Creek, DHA Phase 8', DAWN(1191902), [
    I('Iced mocha latte (regular)', 'mocha', R), I('Iced caramel latte (regular)', 'caramel_macchiato', R),
    I('Iced vanilla latte (regular)', 'iced_latte', { ...R, servings: 1.1 }), I('Hot mocha latte', 'mocha', R),
    I('Matcha latte', 'matcha_latte', R), I('Peach mojito', 'mint_lemonade', R), I('Fudge brownie', 'brownie', R)]),
  P('sweet-greens-khi3', 'Sweet Greens', 'Karachi', 'DHA Phase 8', 'https://images.dawn.com/news/1195853/review-healthy-eateries-dont-last-in-karachi-but-sweet-greens-just-might', [
    I('Roasted garlic soup', 'cream_soup', { ...R, servings: 0.9 }), I('Cowboy pasta (calorie-counted)', 'creamy_pasta', { ...R, servings: 0.9 }),
    I('Chilli labneh with roasted garlic and dill', 'labneh', R), I('Bianca pizza on wholewheat crust (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Grazing platter (tzatziki, French onion dip, hummus)', 'hummus', { ...R, servings: 1.5 }), I('Caesar wrap', 'chicken_wrap', R),
    I('Burrito bowl', 'burrito', R), I('Drunken noodles', 'pad_thai', R),
    I('Sugar-free dark chocolate mocha cheesecake', 'cheesecake', { ...R, servings: 0.85 }), I('Blondie', 'brownie', R)]),

  // ---------------- PECHS, Tipu Sultan Road and SMCHS ----------------
  P('olive-tree-khi3', 'Olive Tree Bistro & Bakery', 'Karachi', 'Tipu Sultan Road, KMCHS', W(16210891), [
    I('Breakfast plate (scrambled eggs, seared beef, mushrooms, parmesan)', 'english_breakfast', { ...R, servings: 0.9 }),
    I('Halloumi tacos (2)', 'tacos', R), I('Fish and chips sandwich', 'fish_and_chips', { ...R, servings: 0.8 }),
    I('Margherita pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Jamaican jerk chicken', 'grilled_chicken_meal', R),
    I('Steak sliders (2)', 'beef_burger', R), I('Spicy chicken sandwich', 'zinger_burger', R), I('Olive Tree beef burger', 'beef_burger', R),
    I('Brazilian lemonade', 'mint_lemonade', R)]),
  P('artisan-coffee-khi3', 'Artisan Coffee Roaster', 'Karachi', 'Tipu Sultan Road, KMCHS / PECHS', BS_COFFEE, [
    I('Hot Spanish latte (regular)', 'spanish_latte', R), I('Vanilla latte over ice', 'iced_latte', { ...R, servings: 1.1 }),
    I('Mocha Majestic latte', 'mocha', R), I('Butter croissant', 'croissant', R), I('Pistachio croissant', 'croissant', { ...R, servings: 1.5 })], { check: true }),
  P('new-york-coffee-khi3', 'New York Coffee', 'Karachi', 'SMCHS (first outlet opened on Zamzama)', 'https://dawn.com/news/1138573', [
    I('Crêpe with smoked turkey and mushrooms', 'crepe', R), I('Chicken Mediterranean wrap', 'chicken_wrap', R),
    I('Grilled mozzarella pesto sandwich', 'panini', R), I('Chicken fajita sizzler', 'grilled_chicken_meal', { ...R, servings: 1.2 }),
    I('Red velvet cake (slice)', 'cake_slice', { ...R, servings: 1.3 }), I('New York cheesecake', 'cheesecake', R),
    I('Caramel macchiato', 'caramel_macchiato', R), I('Cappuccino', 'cappuccino', R), I('Kona mocha frappe', 'frappuccino', R)], { check: true }),

  // ---------------- Hotel lobby café ----------------
  P('cinnamon-lounge-khi3', 'Cinnamon Lounge (Avari Towers)', 'Karachi', 'Lobby, Avari Towers, Fatima Jinnah Road', AVARI, [
    I('Butter croissant', 'croissant', R), I('Pastry (slice)', 'pastry', R), I('Iced coffee', 'iced_latte', R),
    I('Smoothie', 'smoothie', R), I('Milkshake', 'milkshake', R)], { check: true }),

  // ================= UPSCALE RESTAURANTS =================

  // ---------------- Clifton ----------------
  P('the-deli-khi3', 'The Deli', 'Karachi', 'House C-29, 33-A Street, Block 4, Clifton', W(3037601), [
    I('Modern mezze platter', 'hummus', { ...R, servings: 1.5 }), I('Greek calamari', 'fried_calamari', R),
    I('Beef carpaccio', 'steak', { ...R, servings: 0.5 }), I('Halloumi salad', 'greek_salad', { ...R, servings: 1.1 }),
    I('Beef khao suey', 'ramen', { ...R, servings: 1.2 }), I('Parmesan ravioli', 'creamy_pasta', R),
    I('Char-grilled steak on creamed spinach with fries', 'steak', { ...R, servings: 1.2 }), I('Thai green curry', 'thai_green_curry', R),
    I('Pan-seared sole', 'grilled_fish', R), I('Feta honey kadaif', 'kunafa', { ...R, servings: 0.8 })]),
  P('the-patio-khi3', 'The Patio', 'Karachi', 'F-50/1, F-Street, Block 4, Clifton', W(3037580), [
    I('Honey crunch lotus stems', 'pakora', { ...R, servings: 1.2 }), I('Mezze platter', 'hummus', { ...R, servings: 1.5 }),
    I('Paneer & mushroom kuzhambu', 'palak_paneer', R), I('English breakfast', 'english_breakfast', R),
    I('Mediterranean breakfast (eggs, brown bread)', 'scrambled_eggs', { ...R, servings: 1.3 }),
    I('Smashed surf and turf burger', 'beef_burger', { ...R, servings: 1.3 }), I('Grilled roast beef and cheddar', 'grilled_sandwich', { ...R, servings: 1.2 }),
    I('Grilled chicken truffle fettuccine', 'creamy_pasta', { ...R, servings: 1.1 }), I('Chicken scallopini', 'grilled_chicken_meal', R),
    I('Steak', 'steak', R)]),
  P('cote-rotie-khi3', 'Côte Rôtie', 'Karachi', 'Alliance Française, Block 8, Clifton', 'https://www.zameen.com/blog/best-brunch-restaurants-karachi.html', [
    I('Beef tacos (2)', 'tacos', R), I('Moroccan chicken tacos (2)', 'tacos', R), I('Deep-fried brie with cranberry jam', 'mozzarella_sticks', R),
    I('Mushroom steak', 'steak', R), I('Lamb shank', 'lamb_shank', R), I('Wild mushroom linguine', 'creamy_pasta', R),
    I('Brown butter fettuccine Alfredo', 'creamy_pasta', { ...R, servings: 1.1 }), I('Eggs Benedict', 'eggs_benedict', R),
    I('Brioche French toast with caramelised bananas', 'french_toast', { ...R, servings: 1.2 }), I('Chocolate tart', 'pastry', { ...R, servings: 1.2 })]),
  P('the-east-end-khi3', 'The East End', 'Karachi', 'Plot CC, 2 Khaliq-uz-Zaman Road, Block 8, Clifton (off Teen Talwar)', W(2670931), [
    I('Bari mirchi (stuffed chilli)', 'pakora', R), I('Vegetable-filled chicken balls', 'nuggets', R),
    I('Roasted lamb in seven spices (7-spice raan)', 'lamb_shank', R), I('Orange garlic chicken', 'chilli_chicken', R),
    I('Bohra fried chicken', 'fried_chicken', R), I('Prawn biryani', 'chicken_biryani', R), I('Afghan rosh', 'mutton_rosh', R),
    I('Portable halwa puri', 'halwa_puri', { ...R, servings: 0.5 }), I('Egg pudding with rabri', 'creme_brulee', R), I('Kulfi', 'kulfi', R)]),
  P('jinsoku-khi3', 'Jinsoku by Edo', 'Karachi', "D-82 (Niazi's), next to Café Flo, Block 4, Clifton", W(10198240), [
    I('Red snapper ceviche', 'grilled_fish', { ...R, servings: 0.6 }), I('Tuna tacos (2)', 'tacos', { ...R, servings: 0.8 }),
    I('Gyu Naku Nana (wagyu)', 'steak', { ...R, servings: 0.8 }), I('Spicy tuna maki (8 pcs)', 'sushi_roll', R),
    I('Dynamite roll (8 pcs)', 'sushi_roll', { ...R, servings: 1.2 }), I('Yakitori chicken', 'chicken_boti', R),
    I('Yakitori prawns', 'grilled_fish', { ...R, servings: 0.7 }), I('Chicken teppanyaki', 'grilled_chicken_meal', R),
    I('Charred beef teriyaki', 'teriyaki_chicken_rice', { ...R, servings: 1.1 }), I('Wok hei chicken', 'chilli_chicken', R)]),
  P('yazu-khi3', 'Yazu', 'Karachi', 'D-72, Block 4, Clifton', BS_JAPAN, [
    I('Salmon teriyaki', 'grilled_fish', R), I('Cappuccino roll (8 pcs)', 'sushi_roll', R), I('Wasabi beef', 'chilli_chicken', R),
    I('Assorted nigiri (6 pcs)', 'sushi_roll', { ...R, servings: 0.8 }), I('Crispy California maki (8 pcs)', 'sushi_roll', { ...R, servings: 1.1 })], { check: true }),
  P('mizu-khi3', 'Mizu', 'Karachi', 'Koel Gallery, Block 4, Clifton (replaced Koel Café)', DAWN(1195158), [
    I('Chicken lime coconut soup', 'tom_yum', { ...R, servings: 1.2 }), I('Thai steamed fish', 'grilled_fish', R),
    I('Thai green curry', 'thai_green_curry', R), I('Sesame beef', 'chilli_chicken', { ...R, servings: 1.1 }),
    I('Popcorn beef', 'chilli_chicken', R), I('Peanut butter beef', 'chilli_chicken', { ...R, servings: 1.1 }),
    I('Wasabi salmon crostini', 'garlic_bread', R), I('Chicken pancakes', 'chicken_wrap', { ...R, servings: 0.8 })]),
  P('cosmopolitan-khi3', 'Cosmopolitan', 'Karachi', 'Dolmen Mall, Block 4, Clifton', W(10190828), [
    I('Tabasco spiked penne', 'pasta_arrabbiata', R), I('Chilli garlic prawn pasta', 'pasta_arrabbiata', { ...R, servings: 1.1 }),
    I('Beef medallions', 'steak', R), I('Raspberry cheesecake', 'cheesecake', R), I('Monster shake', 'milkshake', { ...R, servings: 1.6 })], { check: true }),

  // ---------------- Zamzama and DHA Phase 5 ----------------
  P('loco-khi3', 'Loco', 'Karachi', '14-C, 10th Commercial Lane, Zamzama, DHA Phase 5', FINE, [
    I('Patatas bravas', 'fries', R), I('Fried calamari', 'fried_calamari', R), I('Gambas prawns', 'grilled_fish', { ...R, servings: 0.8 }),
    I('Carne asada tacos (2)', 'tacos', R), I('Provoleta (grilled cheese)', 'mozzarella_sticks', R),
    I('Steak and gorgonzola sandwich', 'grilled_sandwich', { ...R, servings: 1.3 }),
    I('Bresaola e rucola pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Chicken thighs over potato cubes with guacamole', 'grilled_chicken_meal', R)]),
  P('nawabs-dynasty-khi3', "Nawab's Dynasty", 'Karachi', 'Plot 1-C, Zamzama Commercial, DHA Phase 5', W(415206), [
    I('Fried prawns', 'prawn_tempura', R), I('BBQ mix platter (per person)', 'mixed_grill', R), I('Mutton chops', 'mutton_chops', R),
    I('Mutton karahi (per person)', 'mutton_karahi', { ...R, servings: 1.5 }), I('Butter chicken', 'butter_chicken', R),
    I('Paneer kofta', 'palak_paneer', R), I('Paneer karahi', 'palak_paneer', { ...R, servings: 1.1 }), I('Chicken fried rice', 'egg_fried_rice', R)]),
  P('cafe-1947-khi3', 'Café 1947', 'Karachi', 'Badar Commercial, DHA Phase 5', DAWN(1194663), [
    I('Chapli kebab', 'chapli_kebab', R), I('Baked chicken with saffron rice', 'grilled_chicken_meal', { ...R, servings: 1.3 }),
    I('Mutton rosh', 'mutton_rosh', R), I('Ghutwa kebab (2)', 'seekh_kebab', { ...R, servings: 2 }), I('Galawati kebab (2)', 'shami_kebab', { ...R, servings: 2 }),
    I('Nargisi koftay', 'qeema', { ...R, servings: 1.3 }), I('Kebab koobideh', 'koobideh_kebab', R), I('Kabuli pulao', 'kabuli_pulao', R),
    I('Sindhi biryani', 'chicken_biryani', R), I('Serkanjebin', 'mint_lemonade', R)]),

  // ---------------- DHA Phase 6 (Bukhari, Nishat) ----------------
  P('crying-tiger-khi3', 'Crying Tiger', 'Karachi', '25-C, Nishat Lane 1, DHA Phase 6', W(11742964), [
    I('Tom yum soup with prawns', 'tom_yum', R), I('Coconut soup', 'tom_yum', { ...R, servings: 1.3 }), I('Papaya salad', 'salad', { ...R, servings: 1.2 }),
    I('Steamed fish', 'grilled_fish', R), I('Basil chicken', 'chilli_chicken', R), I('Crying tiger beef', 'steak', { ...R, servings: 0.9 }),
    I('Pad Thai', 'pad_thai', R), I('Drunken noodles', 'pad_thai', R), I('Prawn toast', 'prawn_tempura', R),
    I('Thai beef noodle soup', 'ramen', R)]),
  P('k-pav-khi3', 'K Pav', 'Karachi', 'Bukhari Commercial, DHA Phase 6', DAWN(1193825), [
    I('The Jungly Chicken', 'chilli_chicken', R), I('Corn bhajia chaat', 'pakora', { ...R, servings: 1.2 }),
    I('Momos (chicken, 6)', 'dumplings', R), I('Veg Manchurian', 'manchurian', { ...R, servings: 0.8 }), I('Chicken 65', 'chilli_chicken', R),
    I('Butter chicken', 'butter_chicken', R), I('Lachha paratha', 'lachha_paratha', R), I('Daal makhani', 'daal_makhani', R)]),
  P('the-verge-khi3', 'The Verge', 'Karachi', '14-C, Lane 9, Bukhari Commercial, DHA Phase 6', DAWN(1184651), [
    I('Beef carpaccio with onion gelato', 'steak', { ...R, servings: 0.5 }), I('Three chilli calamari', 'fried_calamari', R),
    I('Sea & Land combo', 'steak', { ...R, servings: 1.3 }), I('Grilled lobster', 'grilled_fish', { ...R, servings: 1.2 }),
    I('Seafood roll', 'grilled_sandwich', R), I('Apple pie', 'pastry', { ...R, servings: 1.3 }),
    I('Honey, ginger, turmeric gelato', 'ice_cream', R)], { check: true }),

  // ---------------- DHA Phase 8 and the seafront ----------------
  P('sukhumvit-khi3', 'Sukhumvit', 'Karachi', 'DHA Phase 8 (reservation only, Wed-Sun evenings)', DAWN(1195504), [
    I('Tom yum goong (per person, bowl serves 2)', 'tom_yum', R), I('Tom kha gai', 'tom_yum', { ...R, servings: 1.3 }),
    I('Som tum (papaya salad)', 'salad', { ...R, servings: 1.2 }), I('Pak krapao gai (basil chicken)', 'chilli_chicken', R),
    I('Neua pad nam man hoi (beef in oyster sauce)', 'chilli_chicken', { ...R, servings: 1.1 }), I('Green curry', 'thai_green_curry', R),
    I('Gaeng daeng gai (red curry)', 'thai_green_curry', R), I('Pad Thai', 'pad_thai', R),
    I('Pla ma kham (tamarind fish, 3 pieces)', 'fried_fish', { ...R, servings: 1.3 }), I('Mango sticky rice', 'zarda', R)]),
  P('nori-khi3', 'Nori', 'Karachi', '23-C, Street 10, Zulfiqar Commercial, DHA Phase 8', BS_JAPAN, [
    I('Crispy California roll (8 pcs)', 'sushi_roll', { ...R, servings: 1.1 }), I('Black caviar truffle roll (8 pcs)', 'sushi_roll', R),
    I('Spicy tuna sushi (8 pcs)', 'sushi_roll', R), I('Dragon roll (8 pcs)', 'sushi_roll', { ...R, servings: 1.2 }),
    I('Kappa maki roll', 'sushi_roll', { ...R, servings: 0.7 }), I('Salmon temari roll', 'sushi_roll', R), I('Miso beef', 'chilli_chicken', R)], { check: true }),
  P('sea-salt-khi3', 'Sea Salt Co.', 'Karachi', 'Emaar Ocean Front, DHA Phase 8', W(7125316), [
    I('Snapper in lemon and garlic', 'grilled_fish', R), I('Creamy basil grilled snapper', 'grilled_fish', { ...R, servings: 1.1 }),
    I('Mushroom soup', 'cream_soup', R), I('Club sandwich', 'club_sandwich', R), I('Beef sandwich', 'grilled_sandwich', R),
    I('Beef pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Crunchy chicken', 'fried_chicken', R), I('Mint lemonade', 'mint_lemonade', R)]),

  // ---------------- Hotel restaurants (Civil Lines, Club Road, Saddar) ----------------
  P('lotus-court-khi3', 'Lotus Court (Mövenpick)', 'Karachi', 'Mövenpick Hotel, Club Road, Civil Lines', MOV('lotus-court'), [
    I('Shuizhu chicken Chungking style', 'chilli_chicken', { ...R, servings: 1.2 }), I('Mapo tofu', 'chilli_chicken', { ...R, servings: 0.9 }),
    I('Yun Xiang chilli prawns', 'chilli_chicken', R), I('Szechuan chicken', 'chilli_chicken', R),
    I('Lotus special soup', 'hot_sour_soup', R), I('Vegetable dim sum', 'dumplings', R)]),
  P('sky-bbq-khi3', 'Sky BBQ (Avari Towers)', 'Karachi', 'Rooftop, Avari Towers, Fatima Jinnah Road', AVARI, [
    I('Buffet: grilled mutton ribs', 'mutton_chops', R), I('Buffet: spicy beef kebabs (2)', 'seekh_kebab', { ...R, servings: 2 }),
    I('Buffet: chicken tikka', 'chicken_tikka', R), I('Buffet: Afghani tikka', 'malai_boti', R), I('Buffet: pulao', 'chicken_pulao', R),
    I('Buffet: grilled fish', 'grilled_fish', R), I('Buffet: biryani', 'chicken_biryani', R),
    I('Wood-fired pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 })]),
  P('asia-live-khi3', 'Asia Live (Avari Towers)', 'Karachi', 'Avari Towers, Fatima Jinnah Road', AVARI, [
    I('Buffet: beef in oyster sauce', 'chilli_chicken', R), I('Buffet: chicken in black bean sauce', 'chilli_chicken', R),
    I('Buffet: wok-fried noodles', 'chow_mein', R), I('Tandoori naan', 'naan', R), I('Breakfast: made-to-order omelette', 'omelette', R)], { check: true }),
  P('marco-polo-khi3', 'Marco Polo (Pearl-Continental Karachi)', 'Karachi', 'Pearl-Continental Hotel, Club Road, Civil Lines', W(2670949), [
    I('Stuffed spinach fish', 'grilled_fish', { ...R, servings: 1.2 }), I('Hi-tea: fried fish', 'fried_fish', R),
    I('Hi-tea: assorted sandwiches (2 fingers)', 'club_sandwich', { ...R, servings: 0.7 }), I('Hi-tea: pizza (1 slice)', 'pizza_slice', R),
    I('Hi-tea: salad', 'salad', R), I('Gulab jamun (2)', 'gulab_jamun', R)], { check: true }),
  P('bistro-rozana-khi3', 'Bistro Rozana (Karachi Marriott)', 'Karachi', 'Karachi Marriott, Abdullah Haroon Road, Civil Lines (formerly Nadia Café)', W(2670978), [
    I('Hi-tea: kachori', 'kachori', R), I('Mutton bhuna gosht', 'mutton_karahi', R), I('Club sandwich', 'club_sandwich', R),
    I('Gulab jamun (2)', 'gulab_jamun', R), I('Shahi tukra', 'rabri', { ...R, servings: 1.3 }), I('Mango mousse', 'creme_brulee', { ...R, servings: 0.9 }),
    I('Cappuccino', 'cappuccino', R)], { check: true }),
];
