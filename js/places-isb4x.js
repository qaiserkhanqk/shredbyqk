// Islamabad and Rawalpindi cafés, specialty coffee, bakery-cafés, patisseries and dessert spots (round 4), researched
// Dec 2026 from Wanderlog place pages (the Google reviews and menu snippets they quote), Arab News, Brandsynario, the
// Baked.pk opening post (Mar 2026), foodpanda listing snippets (menu item names and cup sizes only) and the cafés' own
// sites (Cafe 24/7 at the Islamabad Hotel, CafeMeet&Eat). Menu items are ones these sources actually name. None of these
// places publishes nutrition figures, so every item is a QK estimate from the closest dish model. Places marked `check`
// were weakly sourced (few named items, review-only menus or rotating flavours). Bahria Town Phase 4/7 is filed under
// Rawalpindi, as in places-isb.js.
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;

export const ISB4X_PLACES = [
  // ---------------- Specialty coffee, Islamabad ----------------
  P('coffeemistry-isb4', 'Coffeemistry', 'Islamabad', 'Caltex station, F-7 Markaz (near Safa Gold Mall)', W(16295643), [
    I('V60 pour-over', 'americano', R), I('Cortado', 'flat_white', { ...R, servings: 0.6 }), I('Espresso', 'espresso', R),
    I('Spanish latte (8 oz)', 'spanish_latte', { ...R, servings: 0.75 }), I('Iced Spanish latte (12 oz)', 'spanish_latte', R),
    I('Matcha latte', 'matcha_latte', R), I('Flavoured cold brew', 'cold_brew', R), I('Glazed lemon cake slice', 'cake_slice', R),
    I('Brownie', 'brownie', R), I('Apple pie', 'pastry', { ...R, servings: 1.3 })]),
  P('native-coffee-isb4', 'Native Specialty Coffee & Eatery', 'Islamabad', 'Ground floor, Mosaic District, I-8 Markaz', W(13282295), [
    I('Ceremonial-grade matcha latte', 'matcha_latte', R), I('Spanish latte', 'spanish_latte', R),
    I('Kyoto latte (matcha and espresso)', 'matcha_latte', R), I('Iced Kyoto Spanish latte', 'spanish_latte', { ...R, servings: 1.1 }),
    I('Honey cinnamon coffee', 'latte', { ...R, servings: 1.1 }), I('Classic sandwich', 'club_sandwich', { ...R, servings: 0.8 }),
    I('Thai chicken salad', 'caesar_salad', R), I('Quinoa salad', 'greek_salad', R), I('Beef truffle burger', 'beef_burger', R)]),
  P('lespresso-isb4', "L'espresso", 'Islamabad', 'Shop G-6, Liberty Mall, F-11 Markaz', W(7714947), [
    I('Flat white', 'flat_white', R), I('Spanish latte', 'spanish_latte', R), I('Rose matcha latte', 'matcha_latte', R),
    I('Brownie frappe', 'frappuccino', { ...R, servings: 1.2 }), I('Hot chocolate', 'hot_chocolate', R),
    I('French toast', 'french_toast', R), I('Pancakes with fresh fruit', 'pancakes', R),
    I('Smoked sausage shakshuka', 'shakshuka', { ...R, servings: 1.2 }), I('Sundried tomato sandwich', 'grilled_sandwich', R),
    I('Butter chicken pasta', 'creamy_pasta', R), I('Parmesan chicken', 'chicken_parmesan', R), I('Fish and chips', 'fish_and_chips', R)]),
  P('artisan-coffee-isb4', 'Artisan Coffee Roaster', 'Islamabad', 'E-7; New Blue Area', 'https://www.foodpanda.pk/restaurant/oky3/artisan-coffee-roaster-new-blue-area', [
    I('Cappuccino', 'cappuccino', R), I('Flat white', 'flat_white', R), I('Café latte', 'latte', R),
    I('Spanish latte over ice', 'spanish_latte', R), I('Hazelnut latte', 'caramel_macchiato', R),
    I('Mocha Majestic latte', 'mocha', R), I('Speciality-grade matcha latte', 'matcha_latte', R),
    I('Extreme caramel frappe', 'frappuccino', { ...R, servings: 1.2 }), I('Croissant', 'croissant', R)], { check: true }),
  P('coffee-planet-airport-isb4', 'Coffee Planet (Islamabad Airport)', 'Islamabad', 'Islamabad International Airport', W(10350590), [
    I('Cappuccino', 'cappuccino', R), I('Caramel latte', 'caramel_macchiato', R), I('Regular coffee', 'americano', R),
    I('Chicken wrap', 'chicken_wrap', R), I('Chicken pie', 'pastry', { ...R, servings: 1.3 }),
    I('Chicken cheese sandwich', 'grilled_sandwich', R), I('Caesar salad', 'caesar_salad', R)], { check: true }),

  // ---------------- Bakery-cafés, patisseries and hotel cafés, Islamabad ----------------
  P('baked-isb4', 'Baked Islamabad', 'Islamabad', 'Pakland Tower 3, New Blue Area, G-9/2', 'https://baked.pk/blogs/news/baked-islamabad-new-blue-area', [
    I('Dough Bros croissant', 'croissant', R), I('Croissant sandwich', 'croissant', { ...R, servings: 1.8 }),
    I('Wood-fired pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Crack crème brûlée', 'creme_brulee', R),
    I('Bromania strawberry brownie', 'brownie', { ...R, servings: 1.2 }), I('Good Things panini', 'panini', R),
    I('Wimbledown cookie skillet', 'chocolate_chip_cookie', { ...R, servings: 3 }), I('Pastrysio tres leches', 'cake_slice', { ...R, servings: 1.1 }),
    I('Pastrysio lemon tart', 'pastry', R), I('Bilbun Lotus cinnamon roll', 'cinnamon_roll', { ...R, servings: 1.1 }),
    I('Frogurt frozen yoghurt (cup)', 'ice_cream', R)]),
  P('cafe-247-isb4', 'Cafe 24/7 (Islamabad Hotel)', 'Islamabad', 'Lobby, Islamabad Hotel, Civic Centre, G-6', 'https://cafe247.islamabadhotel.com.pk/', [
    I('Plain croissant', 'croissant', R), I('Cheese croissant', 'croissant', { ...R, servings: 1.2 }),
    I('Chocolate croissant', 'croissant', { ...R, servings: 1.2 }), I('Chicken wrap', 'chicken_wrap', R),
    I('Chicken cold sandwich', 'club_sandwich', { ...R, servings: 0.7 }), I('Chocolate fudge cake slice', 'cake_slice', R),
    I('New York cheesecake', 'cheesecake', R), I('Blueberry cheesecake', 'cheesecake', R), I('Walnut brownie', 'brownie', R),
    I('Chocolate chip cookie', 'chocolate_chip_cookie', R), I('Chocolate muffin', 'muffin', R), I('Café latte', 'latte', R)]),
  P('cafemeeteat-isb4', 'CafeMeet&Eat', 'Islamabad', '2nd floor, Evacuee Trust Complex, F-5/1', 'https://cafemeetandeat.cafe/menu.html', [
    I('Butter croissant', 'croissant', R), I('Chocolate fudge cake slice', 'cake_slice', R),
    I('Black forest cake slice', 'cake_slice', R), I('Fresh cream pastry', 'pastry', R),
    I('Chocolate chip cookie', 'chocolate_chip_cookie', R), I('Glazed donut', 'donut', R), I('Chicken patty', 'patties', R)]),
  P('rakaposhi-serena-isb4', 'Rakaposhi Patisserie & Café (Serena)', 'Islamabad', 'Lobby level, Islamabad Serena Hotel, G-5/1', 'https://holidayweekly.pk/rakaposhi-cafe-patisserie', [
    I('Serena club sandwich', 'club_sandwich', R), I('Samosa (2)', 'samosa', { ...R, servings: 2 }),
    I('Omelette with paratha', 'omelette', { ...R, servings: 1.8 }), I('Sweet lassi', 'sweet_lassi', R),
    I('Cream of chicken soup', 'cream_soup', R), I('Thai red curry', 'thai_green_curry', R), I('Pastry', 'pastry', R),
    I('House-made ice cream (2 scoops)', 'ice_cream', R), I('Cappuccino', 'cappuccino', R)], { check: true }),
  P('kurtos-isb4', 'Kurtos', 'Islamabad', 'Mosaic District, I-8 Markaz', W(16779352), [
    I('Cinnamon sugar chimney cake', 'cinnamon_roll', { ...R, servings: 1.3 }),
    I('Nutella chimney cake', 'cinnamon_roll', { ...R, servings: 1.6 }),
    I('Lotus Banana Bliss chimney with ice cream', 'cinnamon_roll', { ...R, servings: 2.2 }),
    I('BBQ and tarragon chicken chimney', 'chicken_wrap', { ...R, servings: 1.1 }),
    I('Kurtos special English breakfast platter', 'english_breakfast', R), I('Chicken mushroom omelette', 'omelette', { ...R, servings: 1.3 }),
    I('Tarragon chicken sandwich', 'grilled_sandwich', R), I('Smoothie bowl', 'smoothie', { ...R, servings: 1.3 }),
    I('Iced Spanish latte', 'spanish_latte', R), I('Karak chai', 'karak_chai', R)]),
  P('incantare-isb4', 'Incantare Coffee Cafe & Grill', 'Islamabad', 'Luxus Mall, Gulberg Greens Block B', W(10838286), [
    I('Gooey brownie', 'brownie', R), I('Intense chocolate fudge cake', 'cake_slice', { ...R, servings: 1.2 }),
    I('Hi-tea platter (per person)', 'club_sandwich', { ...R, servings: 1.3 }), I('Parmesan pasta', 'creamy_pasta', R),
    I('Smoky beef burger', 'beef_burger', R), I('Cappuccino', 'cappuccino', R)], { check: true }),
  P('cafe-soir-isb4', 'Cafe SOIR', 'Islamabad', 'G-6 Markaz', W(14480490), [
    I('Pancakes', 'pancakes', R), I('Cupcake', 'cupcake', R), I('Brownie', 'brownie', R),
    I('Chocolate shake', 'milkshake', R), I('Mango passion mocktail', 'fresh_juice', R),
    I('Blueberry mocktail', 'mint_lemonade', R), I('Café latte', 'latte', R)], { check: true }),
  P('chalet-isb4', 'Chalet', 'Islamabad', 'H-9', W(10838277), [
    I('Pizza fries', 'loaded_fries', R), I('Mushroom lover burger', 'beef_burger', R), I('Chicken panini', 'panini', R),
    I('Pasta', 'creamy_pasta', R), I('Karak chai', 'karak_chai', R), I('Blueberry margarita', 'mint_lemonade', R)], { check: true }),

  // ---------------- Gelato and ice cream, Islamabad ----------------
  P('manolo-gelato-isb4', 'Manolo Gelato', 'Islamabad', 'Centaurus Mall, F-8/4 (also Civic Center, Bahria Town)', W(10970863), [
    I('Cheesecake gelato with strawberry ribbon (cup)', 'ice_cream', { ...R, servings: 1.2 }), I('Brownie gelato cup', 'ice_cream', { ...R, servings: 1.3 }),
    I('Hazelnut crunch gelato (cup)', 'ice_cream', { ...R, servings: 1.2 }), I('Latte gelato (cup)', 'ice_cream', R),
    I('Unicorn gelato (cup)', 'ice_cream', R), I('Mixed berries yoghurt gelato (cup)', 'ice_cream', { ...R, servings: 0.9 }),
    I('Coconut crunch gelato (cup)', 'ice_cream', { ...R, servings: 1.1 })], { check: true }),
  P('sugar-rush-isb4', 'Sugar Rush', 'Islamabad', 'Shaheen Market, E-7', W(10937833), [
    I('Brownie ice cream (2 scoops)', 'ice_cream', { ...R, servings: 1.2 }), I('Bittersweet Symphony ice cream (2 scoops)', 'ice_cream', { ...R, servings: 1.1 }),
    I('Pistachio ice cream (2 scoops)', 'ice_cream', R), I('Chocolate ice cream (2 scoops)', 'ice_cream', R),
    I('Creamy waffle cone (2 scoops)', 'ice_cream', { ...R, servings: 1.4 })], { check: true }),
  P('marble-stone-isb4', 'Marble Stone Ice Creamery', 'Islamabad', 'College Rd (behind ABL), F-7 Markaz', W(3731329), [
    I('Strawberry Cheesecake Fantasy (cup)', 'ice_cream', { ...R, servings: 1.3 }), I('Blues Clues ice cream (cup)', 'ice_cream', { ...R, servings: 1.1 }),
    I('Coffee ice cream (cup)', 'ice_cream', R), I('Chocolate ice cream (cup)', 'ice_cream', R),
    I('Vanilla ice cream (cup)', 'ice_cream', R), I('Berry blend ice cream (cup)', 'ice_cream', R)], { check: true }),

  // ---------------- Bahria Town (Phase 4 and 7) ----------------
  P('bundtly-isb4', 'Bundtly', 'Rawalpindi', 'Plaza 40, Corniche Rd, Bahria Town Phase 4', 'https://www.brandsynario.com/lifestyle/food/why-islamabads-new-viral-floral-matcha/', [
    I('Floral matcha latte (piped frosting petals)', 'matcha_latte', { ...R, servings: 1.4 }),
    I('Floral espresso latte', 'latte', { ...R, servings: 1.4 }), I('Floral tiramisu cup', 'tiramisu', R),
    I('Designer cake slice', 'cake_slice', R), I('Gourmet cinnamon roll', 'cinnamon_roll', { ...R, servings: 1.1 })], { check: true }),
  P('cafe-sol-isb4', 'Café Sol', 'Rawalpindi', 'The Riviera, Street 41, Bahria Town Phase 4', W(3661957), [
    I('Hazelnut latte', 'caramel_macchiato', R), I('Cappuccino', 'cappuccino', R), I('White chocolate chai', 'karak_chai', { ...R, servings: 1.3 }),
    I('French vanilla frappe', 'frappuccino', R), I('Club sandwich', 'club_sandwich', R)], { check: true }),
  P('meseta-isb4', 'Meseta Coffee', 'Rawalpindi', 'The Riviera, Street 41-A, Bahria Town Phase 4', W(13352909), [
    I('Chicken teriyaki sandwich', 'grilled_sandwich', { ...R, servings: 1.1 }), I('Chicken chipotle sandwich', 'grilled_sandwich', { ...R, servings: 1.1 }),
    I('Grilled chicken sandwich', 'grilled_sandwich', R), I('Brownie', 'brownie', R),
    I('Flavoured latte', 'caramel_macchiato', R)], { check: true }),
  P('nutella-spot-isb4', 'The Nutella Spot (Nocciola)', 'Rawalpindi', 'Bahria Heights 3, opp. Arena cinema, Bahria Town Phase 4', W(14023935), [
    I('Nutella crepe', 'crepe', { ...R, servings: 1.2 }), I('Nutella waffle', 'waffles', { ...R, servings: 1.2 }),
    I('Nutella pancakes', 'pancakes', { ...R, servings: 1.1 }), I('Hot lava chocolate cake', 'lava_cake', R),
    I('Nutella cheesecake', 'cheesecake', { ...R, servings: 1.1 }), I('Brownie', 'brownie', R),
    I('Doughnut', 'donut', R), I('Hot chocolate', 'hot_chocolate', R)], { check: true }),
  P('swiss-cafe-bahria-isb4', 'Swiss Cafe Bahria Town', 'Rawalpindi', 'Plaza 157, Spring North, Bahria Town Phase 7', W(20454084), [
    I('Irish nut coffee', 'latte', { ...R, servings: 1.1 }), I('Hot chocolate', 'hot_chocolate', R),
    I('Death by Chocolate cake slice', 'cake_slice', { ...R, servings: 1.3 }), I('Walnut brownie', 'brownie', R),
    I('Cheesecake', 'cheesecake', R), I('Club sandwich', 'club_sandwich', R),
    I('Signature pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Fresh juice', 'fresh_juice', R)]),

  // ---------------- Rawalpindi city and Cantt ----------------
  P('presto-coffee-isb4', 'Presto Coffee', 'Rawalpindi', 'Nur Khan Rd, Chaklala Cantt', W(3357681), [
    I('Beef steak', 'steak', R), I('Chicken steak', 'grilled_chicken_meal', R), I('Classic club sandwich', 'club_sandwich', R),
    I('Hot and sour soup', 'hot_sour_soup', R), I('Choco shake', 'milkshake', R), I('Smoothie', 'smoothie', R),
    I('Hot chocolate', 'hot_chocolate', R), I('Wings', 'wings', R), I('Fries', 'fries', R)]),
  P('front-page-cafe-isb4', 'The Front Page Cafe', 'Rawalpindi', 'The Mall area (near Pearl-Continental), Rawalpindi', W(3308572), [
    I('Club sandwich', 'club_sandwich', R), I('Chicken steak with mushroom sauce', 'grilled_chicken_meal', { ...R, servings: 1.1 }),
    I('Pink Lady mocktail', 'fresh_juice', R), I('Florida Blue mocktail', 'mint_lemonade', R),
    I('Midnight coffee', 'latte', R)], { check: true }),
  P('m2m-papa-coffee-isb4', "M2M's Papa Coffee", 'Rawalpindi', 'BM-04, Madni Market, B-Block, Satellite Town', W(7628921), [
    I('Café latte', 'latte', R), I('Caramel frappe', 'frappuccino', R), I('Lotus shake', 'milkshake', { ...R, servings: 1.2 }),
    I('Hot chocolate', 'hot_chocolate', R), I('Fajita chicken sandwich', 'grilled_sandwich', R), I('BBQ chicken wrap', 'chicken_wrap', R),
    I('Wings', 'wings', R), I('Pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Lava cake with ice cream', 'lava_cake', { ...R, servings: 1.4 }), I('Tiramisu', 'tiramisu', R)]),
  P('de-patisserie-club-isb4', 'De Patisserie Club', 'Rawalpindi', 'Fifth Rd, D Block, Satellite Town', W(7952084), [
    I('Éclair', 'pastry', R), I('Lemon tart', 'pastry', R), I('Doughnut', 'donut', R), I('Cake slice', 'cake_slice', R),
    I('Cold coffee', 'iced_latte', R), I('Soup', 'cream_soup', R), I('Steak', 'steak', R)], { check: true }),
];
