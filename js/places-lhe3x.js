// Lahore high-end cafés, specialty coffee and upscale restaurants (round 3), researched Dec 2026 from Dawn Images
// reviews and round-ups (2019-2025), The News TNS, Daily Times, The Nation, The Friday Times, Wanderlog place pages
// (the Google reviews they quote) and foodpanda listing snippets (menu item names and cup sizes only). Menu items are
// dishes these sources actually name. None of these places publishes nutrition figures, so every item is a QK estimate
// from the closest dish model. Places marked `check` were weakly sourced (few named dishes, an old review or a
// location that is only given as a neighbourhood).
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const DAWN = (id) => `https://images.dawn.com/news/${id}`;
const FP = (id) => `https://www.foodpanda.pk/restaurant/${id}`;

export const LHE3X_PLACES = [
  // ---------------- Specialty coffee and cafés: Gulberg ----------------
  P('contra-lhe3', 'Contra Coffee Shop', 'Lahore', '2A Sir Syed Rd (Ahmed Rd), Block P, Gulberg II', W(7445442), [
    I('Latte', 'latte', R), I('Smoothie bowl', 'smoothie', { ...R, servings: 1.5 }), I('Smoothie', 'smoothie', R),
    I('Waffles', 'waffles', R), I('Pancakes', 'pancakes', R), I('Banoffee pancakes', 'pancakes', { ...R, servings: 1.3 }),
    I('Scrambled eggs on toast', 'scrambled_eggs', R), I('Croissant', 'croissant', R),
    I('Sliders (2)', 'beef_burger', { ...R, servings: 0.8 })]),
  P('yoglicious-lhe3', 'The Urban Cafe Yoglicious', 'Lahore', 'A-48 Ghalib Rd, Block C2, Gulberg III', W(2846850), [
    I('Cappuccino', 'cappuccino', R), I('Hot chocolate cookie skillet', 'chocolate_chip_cookie', { ...R, servings: 3 }),
    I('Mexican breakfast', 'english_breakfast', R), I('Eggs with hash browns', 'scrambled_eggs', { ...R, servings: 1.4 }),
    I('Waffle', 'waffles', R), I('Cheese-stuffed chicken', 'grilled_chicken_meal', { ...R, servings: 1.1 })]),
  P('tenerife-lhe3', 'Tenerife Café', 'Lahore', '11 Jail Rd, Main Gulberg', W(3056538), [
    I('Hummus with chicken', 'hummus', { ...R, servings: 1.5 }), I('Moroccan chicken with garlic rice', 'grilled_chicken_meal', { ...R, servings: 1.1 }),
    I('Chicken cordon bleu', 'chicken_parmesan', R), I('Chicken Florentine', 'grilled_chicken_meal', { ...R, servings: 1.1 }),
    I('Chicken à la Kiev', 'chicken_parmesan', { ...R, servings: 1.1 }), I('Dynamite prawns', 'dynamite_shrimp', R),
    I('Thin-crust pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Lotus cheesecake', 'cheesecake', R),
    I('Molten lava cake', 'lava_cake', R), I('Mint margarita', 'mint_lemonade', R)]),
  P('tattle-lhe3', 'Tattle Teahouse', 'Lahore', '57 Main Boulevard Gulberg; also DHA Phase 5, Sector A', W(11584466), [
    I('Original boba milk tea (regular)', 'bubble_tea', R), I('Matcha boba tea (regular)', 'bubble_tea', R),
    I('Sunrise boba (regular)', 'bubble_tea', R), I('Spiced chai latte', 'latte', R), I('Hazelnut latte', 'latte', { ...R, servings: 1.15 }),
    I('Sourdough pulled beef sandwich', 'panini', { ...R, servings: 1.1 }), I('Chicken ciabatta', 'panini', R),
    I('Lotus cheesecake slice', 'cheesecake', R), I('Cupcake', 'cupcake', R)]),
  P('artisan-coffee-lhe3', 'Artisan Coffee Gulberg', 'Lahore', '34-P Mushtaq Ahmed Gurmani Rd, Gulberg II', W(7787114), [
    I('Pistachio & toffee latte', 'spanish_latte', R), I('Butterscotch iced coffee', 'iced_latte', { ...R, servings: 1.2 }),
    I('Cold mocha latte', 'mocha', R), I('Americano', 'americano', R), I('Frappe', 'frappuccino', R),
    I('Matcha latte', 'matcha_latte', R), I('Hot chocolate', 'hot_chocolate', R),
    I('Strawberry cheese shake', 'milkshake', { ...R, servings: 1.1 }),
    I('Classic chicken sandwich', 'grilled_sandwich', R), I('Jalapeño sandwich', 'grilled_sandwich', R)], { check: true }),
  P('drip-lhe3', 'Drip – Coffee Bakery Kitchen', 'Lahore', 'Gulberg; also Adda Plot', FP('eezz/drip-coffee-bakery-kitchen-gulberg-eezz'), [
    I('Spanish latte', 'spanish_latte', R), I('Honey latte', 'latte', { ...R, servings: 1.15 }),
    I('Tiramisu latte', 'spanish_latte', { ...R, servings: 1.1 }), I('Banana cinnamon latte', 'spanish_latte', R),
    I('Mocha latte', 'mocha', R), I('Butter croissant', 'croissant', R),
    I('Croissant smashed burger', 'beef_burger', { ...R, servings: 1.2 }),
    I('Thai chilli jam chicken sandwich', 'grilled_sandwich', R)]),
  P('loafology-lhe3', 'Loafology', 'Lahore', 'Gulberg', FP('mo3r/loafology-gulberg'), [
    I('Plain croissant', 'croissant', R), I('Chocolate croissant', 'croissant', { ...R, servings: 1.3 }),
    I('Raisin croissant', 'croissant', { ...R, servings: 1.2 }), I('Chocolate almond croissant', 'croissant', { ...R, servings: 1.5 }),
    I('Egg and spinach stuffed croissant', 'croissant', { ...R, servings: 1.7 })]),
  P('sweet-rack-lhe3', 'The Sweet Rack', 'Lahore', 'Gulberg; also Emporium Mall', FP('dg19/the-sweet-rack-gulberg-dg19'), [
    I('Pistachio tres leches', 'cake_slice', { ...R, servings: 1.2 }), I('Lotus tres leches', 'cake_slice', { ...R, servings: 1.2 }),
    I('Bounty tres leches', 'cake_slice', { ...R, servings: 1.2 }), I('Mango tres leches', 'cake_slice', { ...R, servings: 1.1 }),
    I('Chocolate tres leches', 'cake_slice', { ...R, servings: 1.2 }), I('New York cheesecake slice', 'cheesecake', R)]),
  P('the-kitchen-lhe3', 'The Kitchen', 'Lahore', 'Askari Towers, 75/76 D-1 Main Blvd, Gulberg III', W(2670126), [
    I('Thai basil chicken with rice', 'teriyaki_chicken_rice', R), I('Jalapeño chicken steak', 'grilled_chicken_meal', R),
    I('Croissant', 'croissant', R), I('Coffee (latte)', 'latte', R),
    I('Lotus cookie skillet', 'chocolate_chip_cookie', { ...R, servings: 3 })], { check: true }),

  // ---------------- Specialty coffee and cafés: Cantt, Johar Town and others ----------------
  P('double-shot-lhe3', 'Double Shot', 'Lahore', 'Cantt', FP('buzs/double-shot-cantt'), [
    I('Double shot espresso', 'espresso', { ...R, servings: 2 }), I('Cortado', 'flat_white', { ...R, servings: 0.7 }),
    I('Flat white', 'flat_white', R), I('Cappuccino', 'cappuccino', R), I('Hazelnut latte', 'latte', { ...R, servings: 1.15 }),
    I('Spanish latte', 'spanish_latte', R), I('Mocha 101', 'mocha', R), I('Iced vanilla matcha', 'matcha_latte', R),
    I('Iced strawberry matcha', 'matcha_latte', { ...R, servings: 1.1 }), I('Iced salted caramel latte', 'iced_latte', { ...R, servings: 1.2 }),
    I('Roast chicken on sourdough', 'grilled_sandwich', R)]),
  P('house-specialty-lhe3', 'House Specialty Coffee', 'Lahore', 'Cantt and Gulberg; rooftop branch overlooking Badshahi Masjid',
    'https://www.thenews.pk/tns/detail/1412049-the-caf-is-the-reward', [
      I('Hot latte', 'latte', R), I('Iced latte', 'iced_latte', R), I('Iced hazelnut latte', 'iced_latte', { ...R, servings: 1.15 }),
      I('Iced tiramisu latte', 'iced_latte', { ...R, servings: 1.25 }), I('Pistachio cinnamon latte', 'spanish_latte', R),
      I('Espresso', 'espresso', R)], { check: true }),
  P('baked-lhe3', 'Baked', 'Lahore', 'PAF Market, Sarfaraz Rafiqui Rd, Cantt', W(10938803), [
    I('Doughnut', 'donut', R), I('Turkish eggs', 'shakshuka', { ...R, servings: 0.9 }),
    I('Croissant sandwich', 'croissant', { ...R, servings: 1.8 }), I('Mushroom truffle sandwich', 'grilled_sandwich', R),
    I('Korean burger', 'chicken_burger', R), I('Hummus with pita', 'hummus', { ...R, servings: 1.3 }),
    I('Cheesecake', 'cheesecake', R), I('Brownie', 'brownie', R), I('Macarons (3)', 'macarons', { ...R, servings: 3 }),
    I('Smoothie', 'smoothie', R)]),
  P('cakery-lhe3', 'The Cakery', 'Lahore', 'Cantt', FP('no5p/the-cakery-cantt'), [
    I('Bombay coffee cake slice', 'cake_slice', R), I('Nutella fudge brownie', 'brownie', { ...R, servings: 1.2 }),
    I('New York cheesecake slice', 'cheesecake', R),
    I('Moroccan chicken sandwich on olive and rosemary sourdough', 'grilled_sandwich', { ...R, servings: 1.1 }),
    I('House-special sourdough (2 slices)', 'bread_slice', { ...R, servings: 2 })], { check: true }),
  P('crumbs-lhe3', 'Crumbs The Bakers', 'Lahore', '9-B1 Johar Town Phase 1', W(7656874), [
    I('Sourdough (2 slices)', 'bread_slice', { ...R, servings: 2 }), I('Jalapeño cheese sourdough (2 slices)', 'bread_slice', { ...R, servings: 2.4 }),
    I('Garlic and turmeric sourdough (2 slices)', 'bread_slice', { ...R, servings: 2 }), I('Almond croissant', 'croissant', { ...R, servings: 1.6 }),
    I('Cookie croissant', 'croissant', { ...R, servings: 1.7 }), I('Ciabatta roll', 'bread_slice', { ...R, servings: 2.5 }),
    I('Garlic knots', 'garlic_bread', R), I('Cheese multigrain chicken sandwich', 'grilled_sandwich', R)]),

  // ---------------- Steakhouses ----------------
  P('butchers-lhe3', "Butcher's Steakhouse", 'Lahore', '158-P, Gulberg II', W(9006476), [
    I('Tenderloin steak', 'steak', R), I('Ribeye steak', 'steak', { ...R, servings: 1.2 }), I('Sirloin steak', 'steak', R),
    I('Tomahawk (shared, per person)', 'steak', { ...R, servings: 1.5 }), I('Porterhouse', 'steak', { ...R, servings: 1.4 }),
    I('Brisket', 'steak', { ...R, servings: 1.1 }), I('Beef burger', 'beef_burger', R), I('Taco trio', 'tacos', R),
    I('Beef crostini', 'garlic_bread', { ...R, servings: 1.2 }), I('Mashed potatoes (side)', 'mashed_potatoes', R)]),
  P('steakaway-lhe3', 'SteakAway', 'Lahore', '82 A-E-1 Main Blvd, Gulberg II', W(11469603), [
    I('Live butter steak', 'steak', { ...R, servings: 1.1 }), I('Rib eye with mushroom sauce', 'steak', { ...R, servings: 1.2 }),
    I('Fillet mignon with mash and grilled vegetables', 'steak', R), I('Moroccan chicken steak', 'grilled_chicken_meal', R),
    I('Stuffed chicken', 'grilled_chicken_meal', { ...R, servings: 1.1 }), I('Beef butter smash burger', 'beef_burger', { ...R, servings: 1.1 }),
    I('Alfredo pasta', 'creamy_pasta', R), I('Loaded fries', 'loaded_fries', R), I('Cheese sticks', 'mozzarella_sticks', R),
    I('Tacos (3)', 'tacos', R)]),
  P('bovinoes-lhe3', 'Bovinoes Steak House', 'Lahore', '254 Street 1, Sector FF, DHA Phase 4', W(10214002), [
    I('T-bone steak', 'steak', { ...R, servings: 1.3 }), I('Rib-eye steak', 'steak', { ...R, servings: 1.2 }),
    I('Fillet mignon', 'steak', R), I('Chicken fillet with jalapeño cream sauce and pasta', 'chicken_parmesan', { ...R, servings: 1.1 }),
    I('Portuguese chicken', 'peri_peri_chicken', R), I('Chicken burger', 'chicken_burger', R), I('Salad', 'salad', R)]),
  P('rare-lhe3', 'RARE', 'Lahore', 'Rooftop, Gulberg Galleria, 18 Main Blvd Gulberg', W(10727074), [
    I('T-bone steak', 'steak', { ...R, servings: 1.3 }), I('Butter beef steak', 'steak', { ...R, servings: 1.1 }),
    I('Béarnaise steak', 'steak', { ...R, servings: 1.15 }), I('Bone marrow steak', 'steak', { ...R, servings: 1.2 }),
    I('Stuffed chicken', 'grilled_chicken_meal', { ...R, servings: 1.1 }), I('Mustard chicken', 'grilled_chicken_meal', R),
    I('Honey sesame chicken', 'grilled_chicken_meal', { ...R, servings: 1.1 }), I('Grilled half chicken', 'roast_chicken', R),
    I('Caesar salad', 'caesar_salad', R), I('Chicken bruschetta', 'garlic_bread', { ...R, servings: 1.2 }),
    I('Strawberry mojito', 'mint_lemonade', R)]),

  // ---------------- Continental and Italian ----------------
  P('urbn-lhe3', 'URBN', 'Lahore', 'Opposite Mall 1, Main Blvd Gulberg', W(6829252), [
    I('Cordon chicken', 'chicken_parmesan', R), I('Parmesan chicken', 'chicken_parmesan', R),
    I('Tuscan chicken', 'grilled_chicken_meal', { ...R, servings: 1.1 }), I('Marrakesh chicken', 'grilled_chicken_meal', R),
    I('Sriracha flamed chicken', 'grilled_chicken_meal', R), I('Ultimate mac and cheese with chicken', 'mac_and_cheese', { ...R, servings: 1.3 }),
    I('Penne pasta', 'creamy_pasta', R), I('Pepperoni pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Chilli con carne fries', 'loaded_fries', R), I('Peach iced tea', 'iced_tea', R)]),
  P('basilico-lhe3', 'Basilico by Sara', 'Lahore', 'Block T, Gulberg II', FP('lqqv/basilico-by-sara'), [
    I('Fettuccine Alfredo', 'creamy_pasta', R), I('Creamy mushroom soup', 'cream_soup', R),
    I('Chicken parmigiana', 'chicken_parmesan', R), I('Sole à la Basilico', 'grilled_fish', R),
    I('Burger and fries', 'beef_burger', R), I('Vol-au-vent', 'pastry', { ...R, servings: 1.5 }), I('Tiramisu', 'tiramisu', R)]),
  P('zaajh-lhe3', 'Zaajh', 'Lahore', 'Raya Fairways Commercial, DHA Phase 6', 'https://www.nation.com.pk/17-May-2025/the-delicate-boldness-of-zaajh-a-culinary-hideout-in-raya-fairways', [
    I('Chicken Normandy', 'grilled_chicken_meal', { ...R, servings: 1.1 }), I('Chicken parmigiano with linguine', 'chicken_parmesan', { ...R, servings: 1.2 }),
    I('Honey lemon chicken', 'grilled_chicken_meal', R), I('Decked steak', 'steak', R), I('Penne arrabbiata', 'pasta_arrabbiata', R),
    I('Chilli aglio prawns', 'grilled_fish', { ...R, servings: 0.8 }), I('Meltdown Symphony burger', 'beef_burger', { ...R, servings: 1.2 }),
    I('Cookie dough cheesecake', 'cheesecake', { ...R, servings: 1.1 }), I('Cookie meltdown', 'chocolate_chip_cookie', { ...R, servings: 3 }),
    I('Beachy Lychee (mocktail)', 'mint_lemonade', R)]),
  P('scafa-lhe3', 'Scafa', 'Lahore', 'Near Mini Market, Gulberg', DAWN(1183562), [
    I('Sriracha grilled prawns', 'grilled_fish', { ...R, servings: 0.8 }), I('Burrata with tomatoes', 'greek_salad', R),
    I('Nut-crusted salmon with quinoa', 'grilled_fish', { ...R, servings: 1.2 }), I('Prawn cannelloni', 'lasagna', R),
    I('Sun-dried tomato tortellini', 'creamy_pasta', R), I('Fillet mignon (200 g) with garlic mash', 'steak', R)], { check: true }),
  P('aristo-polo-lhe3', 'Aristo Polo', 'Lahore', 'DHA Phase 8, by Ring Road', 'https://dailytimes.com.pk/1303033/', [
    I('Peach juice', 'fresh_juice', R), I('Falsa juice', 'fresh_juice', R), I('Broccoli soup', 'cream_soup', R),
    I('OG tacos (3)', 'tacos', R), I('Baked trout', 'grilled_fish', R)], { check: true }),

  // ---------------- Pan-Asian and Japanese ----------------
  P('gaia-lhe3', "GAI'A Japanese Fusion", 'Lahore', 'CCA-142, Sector C, DHA Phase 5', W(2970309), [
    I("GAI'A maki (8 pieces)", 'sushi_roll', R), I('California maki (8 pieces)', 'sushi_roll', R),
    I('Chicken teriyaki with rice', 'teriyaki_chicken_rice', R), I('Chicken teppanyaki', 'teriyaki_chicken_rice', R),
    I('Miso black cod', 'grilled_fish', R), I('Mongolian crispy chicken', 'chilli_chicken', R), I('Ramen', 'ramen', R),
    I('Chicken steak', 'grilled_chicken_meal', R), I('Alfredo pasta', 'creamy_pasta', R), I('Matcha latte', 'matcha_latte', R)]),
  P('oka-lhe3', 'OKA Pan Asian and Sushi', 'Lahore', '149 CCA, Sector C, DHA Phase 5', W(11488669), [
    I('Dynamite prawns', 'dynamite_shrimp', R), I('Gyoza (6)', 'dumplings', R),
    I('Chicken teriyaki with garlic black seed rice', 'teriyaki_chicken_rice', R), I('Sweet and sour chicken', 'manchurian', R),
    I('Glazed sesame chicken', 'chilli_chicken', R), I('Kung pao chicken', 'chilli_chicken', R),
    I('Dynamite sushi roll', 'sushi_roll', { ...R, servings: 1.2 }), I('Nigiri (4 pieces)', 'sushi_roll', { ...R, servings: 0.6 }),
    I('Cashew nut rice', 'egg_fried_rice', { ...R, servings: 1.1 }), I('Fish chilli dry', 'chilli_chicken', R)]),
  P('novu-lhe3', 'NOVU', 'Lahore', 'CC-03 Falcon Downtown, Fazaia Housing Scheme', W(17076671), [
    I('Classic volcano maki roll', 'sushi_roll', { ...R, servings: 1.2 }), I('Sushi platter (12 pieces)', 'sushi_roll', { ...R, servings: 1.5 }),
    I('Hot and sour soup', 'hot_sour_soup', R), I('Cashew nut chicken fried rice', 'egg_fried_rice', { ...R, servings: 1.2 }),
    I('Dynamite prawns', 'dynamite_shrimp', R), I('Kung pao chicken', 'chilli_chicken', R),
    I('Hot garlic chicken', 'chilli_chicken', R)], { check: true }),

  // ---------------- Pakistani fine dining ----------------
  P('junoon-lhe3', 'Junoon Restaurant', 'Lahore', 'Plot 1, Block C1, Gulberg III', W(3056549), [
    I('Koyla chicken karahi', 'chicken_karahi', R), I('Roasted mutton chops', 'mutton_chops', R),
    I('Patakha chicken', 'chicken_boti', R), I('Seekh kebab', 'seekh_kebab', R), I('Chicken tikka (BBQ)', 'chicken_tikka', R),
    I('Naan', 'naan', R), I('Mint margarita', 'mint_lemonade', R)]),
  P('dumpukht-kitchen-lhe3', 'Dumpukht Kitchen', 'Lahore', '43-C1, Gulberg III', W(10600481), [
    I('Till mill jheenga (sesame prawns)', 'prawn_tempura', R), I('Lakhnavi murgh qorma', 'chicken_qorma', R),
    I('Mutton karahi', 'mutton_karahi', R), I('Shami burger', 'anda_shami_burger', R), I('BBQ seekh kebab', 'seekh_kebab', R),
    I('Naan', 'naan', R)]),
  P('gadrung-lhe3', 'Gadrung', 'Lahore', 'DHA Phase 1', DAWN(1193929), [
    I('Hyderabadi platter (dum ka qeema, khatti daal, khattay aloo, rice)', 'qeema', { ...R, servings: 1.8 }),
    I('Hyderabadi qorma pulao', 'chicken_pulao', { ...R, servings: 1.2 }), I('Mirchi ka salan with mutton', 'mutton_qorma', R),
    I('Bhagaray baingan', 'mix_sabzi', R), I('Baingan ka bhurta', 'mix_sabzi', R),
    I('Laal Doshala (patakha chicken)', 'chicken_boti', R), I('Baked beef pasanda roll', 'paratha_roll', R),
    I('Whole wheat ghee paratha', 'paratha', R), I('Kiraam ki kheer', 'kheer', R), I('Kashmiri chai', 'chai', { ...R, servings: 1.3 }),
    I('Aam panna', 'fresh_juice', R)]),
  P('skye-lhe3', 'The Skye Restaurant', 'Lahore', 'Indigo Heights, 3 Noor Jahan Rd, Gulberg III', W(4313908), [
    I('Cheese kebabs', 'reshmi_kebab', { ...R, servings: 1.2 }), I('Chicken reshmi handi', 'chicken_handi', R),
    I('Zaitoni handi', 'chicken_handi', R), I('Mutton biryani', 'mutton_biryani', R), I('BBQ seekh kebab', 'seekh_kebab', R),
    I('Fried fish', 'fried_fish', R), I('Gajar halwa', 'gajar_halwa', R)], { check: true }),
  P('poet-lhe3', 'Poet Rooftop Garden', 'Lahore', 'Roundabout, Block M1, Lake City', W(5985004), [
    I('Mutton karahi', 'mutton_karahi', R), I('Mixed BBQ platter (per person)', 'mixed_grill', R),
    I('Seekh kebabs', 'seekh_kebab', R), I('Naan', 'naan', R), I('Pakoras', 'pakora', R),
    I('Karak chai', 'karak_chai', R), I('Pina colada (mocktail)', 'smoothie', R)], { check: true }),

  // ---------------- Hotel restaurants ----------------
  P('mughal-court-lhe3', 'The Mughal Court (Avari Lahore)', 'Lahore', 'Avari Lahore, 87 Shahrah-e-Quaid-e-Azam (The Mall)', DAWN(1191381), [
    I('Murgh-o-badam soup', 'cream_soup', R), I('BBQ platter (Sangam and Kasturi kebab, fish tikka, mutton chops; per person)', 'mixed_grill', R),
    I('Tandoori jheenga', 'grilled_fish', { ...R, servings: 0.8 }), I('Bukhara mutton pulao', 'beef_pulao', R),
    I('Roghan josh', 'mutton_qorma', R), I('Butter chicken', 'butter_chicken', R), I('Nauratan biryani', 'chicken_biryani', R),
    I('Daal mash', 'daal_mash', R), I('Chapli kebab', 'chapli_kebab', R), I('Missi roti', 'tandoori_roti', R),
    I('Qandhari naan', 'naan', { ...R, servings: 1.2 })]),
  P('nostimo-lhe3', 'Nostimo (Pearl Continental Lahore)', 'Lahore', 'Pearl Continental Hotel, Shahrah-e-Quaid-e-Azam',
    'https://thefridaytimes.com/16-Sep-2024/a-taste-of-greece-in-lahore', [
      I('Mezza platter: hummus', 'hummus', R), I('Mezza platter: tzatziki and feta', 'labneh', R), I('Greek salad', 'greek_salad', R),
      I('Rib croquettes', 'kibbeh', R), I('Moroccan lamb shank with mash', 'lamb_shank', R),
      I('Stuffed chicken tajine with couscous', 'grilled_chicken_meal', { ...R, servings: 1.2 }),
      I('Sokolatopita (chocolate lava cake)', 'lava_cake', R)]),
];
