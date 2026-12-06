// Islamabad upscale, fine-dining and trendy places (round 3), researched Dec 2026 from Dawn Images restaurant reviews
// and iftar round-ups (2024-2026), The News TNS, Pakistan Observer, Sunday Magazine, Wanderlog place pages (the Google
// reviews they quote), Express Tribune, Hospitality Magazine Pakistan, foodpanda listing snippets (menu item names
// only) and the official dining pages of the Islamabad Marriott and Mövenpick Hotel Centaurus. Menu items are dishes
// these sources actually name. None of these restaurants publishes nutrition figures, so every item is a QK estimate
// from the closest dish model. Places marked `check` were weakly sourced (vague location, few named dishes or buffet
// menus that change).
const I = (name, dish, opts = {}, official = null) => ({ name, dish, opts, ...(official ? { official } : {}) });
const R = { style: 'restaurant', styleKnown: true };
const P = (id, name, city, area, url, items, extra = {}) => ({ id, name, type: 'Local', city, area, url, items, ...extra });
const W = (id) => `https://wanderlog.com/place/details/${id}`;
const DAWN = (id) => `https://images.dawn.com/news/${id}`;
const MOV = (slug) => `https://movenpick.accor.com/en/asia/pakistan/islamabad/movenpick-hotel-centaurus-islamabad/restaurants/${slug}.html`;
const MARRIOTT = 'https://marriott.com/hotels/hotel-information/restaurant/isbpk-islamabad-marriott-hotel';

export const ISB3X_PLACES = [
  // ---------------- F-6 Markaz and Kohsar ----------------
  P('amberroom-isb3', 'AmberRoom', 'Islamabad', '2nd floor, F-6 Markaz (near Fuoco and Sumo)', DAWN(1196057), [
    I('Earl Grey matcha latte', 'matcha_latte', R), I('Spanish latte', 'spanish_latte', R),
    I('Five-piece breakfast (croissant, whipped ricotta, avocado smash, cold cuts, scrambled eggs)', 'english_breakfast', { ...R, servings: 0.9 }),
    I('Full breakfast with corn fritter, poached eggs and basil hollandaise', 'eggs_benedict', { ...R, servings: 1.4 }),
    I('Tiramisu French toast', 'french_toast', { ...R, servings: 1.3 }), I('Cinnamon roll', 'cinnamon_roll', R),
    I('Diner pancakes', 'pancakes', R), I('Smashed burger', 'beef_burger', R),
    I('Spaghetti puttanesca', 'pasta_arrabbiata', R)]),
  P('fuoco-isb3', 'Fuoco', 'Islamabad', '1 Agha Khan Rd, F-6 Markaz', 'https://thenews.com.pk/tns/detail/900593-fuoco-islamabad-gets-a-what', [
    I('Wagyu steak (MB9)', 'steak', R), I('Pastrami pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }),
    I('Wood-fired Margherita (2 slices)', 'pizza_slice', { ...R, servings: 2 }), I('Mushroom risotto', 'risotto', R),
    I('Mushroom soup', 'cream_soup', R), I('Spinach soup with poached egg', 'cream_soup', { ...R, servings: 0.9 }),
    I('Fig salad', 'greek_salad', { ...R, servings: 0.9 }), I('Spaghetti and meatballs', 'spaghetti_bolognese', { ...R, servings: 1.1 }),
    I('Clam and spinach ravioli', 'creamy_pasta', { ...R, servings: 0.9 }), I('Modena smashed burger', 'beef_burger', R),
    I('Fried calamari', 'fried_calamari', R), I('Tiramisu', 'tiramisu', R)]),
  P('caffe-praha-isb3', 'Caffé Praha', 'Islamabad', 'F-6 Markaz', 'https://sunday.com.pk/?p=59386', [
    I('Lotus French toast', 'french_toast', { ...R, servings: 1.3 }), I('Cheesy chicken sandwich', 'grilled_sandwich', R),
    I('Buffalo cheese pasta', 'creamy_pasta', R), I('Crème brûlée coffee', 'spanish_latte', { ...R, servings: 1.2 }),
    I('Golden latte', 'latte', R), I('Cappuccino', 'cappuccino', R)], { check: true }),
  P('district-6-isb3', 'District 6', 'Islamabad', 'Shop 7, Block C, F-6 Markaz', W(3064122), [
    I('Tacos (3)', 'tacos', R), I('Mongolian noodles', 'chow_mein', R), I('Beef burger', 'beef_burger', R),
    I('Fries', 'fries', R), I('Chicken nachos', 'nachos', R), I('Buffalo wings', 'wings', R),
    I('Grilled chicken with Mexican sauce and mushrooms', 'grilled_chicken_meal', R), I('Baked fish', 'grilled_fish', R),
    I('Mashed potatoes (side)', 'mashed_potatoes', R), I('Churros', 'donut', { ...R, servings: 1.3 })]),
  P('taksim-isb3', 'Taksim', 'Islamabad', 'Block E, Super Market, F-6 Markaz', W(11701203), [
    I('Lamb Adana kebab (2 skewers)', 'koobideh_kebab', { ...R, servings: 2 }),
    I('Fusion platter for two (per person)', 'mixed_grill', R), I('Chicken wings', 'wings', R),
    I('Hummus', 'hummus', R), I('Lentil soup', 'daal_masoor', R), I('Salad', 'salad', R)], { check: true }),
  P('dahlia-isb3', 'Dahlia', 'Islamabad', 'F-6 Markaz (nursery café, near AmberRoom)', DAWN(1196057), [
    I('Bang Bang prawns', 'dynamite_shrimp', R), I('Detroit-style pizza (2 squares)', 'cheesy_pizza_slice', { ...R, servings: 2 }),
    I('Pepperonica pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }),
    I('Poulet Marrakesh', 'grilled_chicken_meal', R), I('Dirty fries', 'loaded_fries', R),
    I('Lotus French toast', 'french_toast', { ...R, servings: 1.3 }), I('Iced latte', 'iced_latte', R)], { check: true }),

  // ---------------- F-7, F-8 and Centaurus ----------------
  P('tommasini-isb3', 'Tommasini Pasticceria', 'Islamabad', 'F-7 Markaz', DAWN(1192882), [
    I('Melanzane parmigiana', 'lasagna', { ...R, servings: 0.8 }), I('Arancini (3)', 'risotto', { ...R, servings: 0.8 }),
    I('Margherita pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Tagliata di carne with rosemary potatoes', 'steak', R), I('Spaghetti bolognese', 'spaghetti_bolognese', R),
    I('Beef sliders with fries', 'beef_burger', { ...R, servings: 1.1 }), I('Panini', 'panini', R),
    I('Langhe hazelnut mousse cake', 'cake_slice', { ...R, servings: 1.2 }), I('Citron meringue tart', 'pastry', R),
    I('Tiramisu', 'tiramisu', R)]),
  P('rubys-isb3', "Ruby's", 'Islamabad', 'F-8 cul-de-sac', DAWN(1193245), [
    I('Roasted tomato soup with garlic bread', 'tomato_soup', { ...R, servings: 1.5 }),
    I('Broccoli walnut soup', 'cream_soup', R), I('Lemon butter honey prawns', 'grilled_fish', { ...R, servings: 0.8 }),
    I('Fish and chips (2 cod fillets)', 'fish_and_chips', R), I("Ruby's sandwich", 'club_sandwich', R),
    I('Smashed beef burger', 'beef_burger', R), I('Sticky date pudding', 'cake_slice', { ...R, servings: 1.5 }),
    I('Cocoa mousse', 'lava_cake', { ...R, servings: 0.8 }), I('Lava cake', 'lava_cake', R),
    I('Banana bread', 'banana_bread', R), I('Latte', 'latte', R)]),
  P('la-terrazza-isb3', 'La Terrazza', 'Islamabad', '317, 3rd floor, Centaurus Mall, F-8/4', W(2925815), [
    I('Stuffed pineapple chicken', 'grilled_chicken_meal', { ...R, servings: 1.1 }),
    I('Garlic butter steak', 'steak', R), I('T-bone steak', 'steak', { ...R, servings: 1.3 }),
    I('Rib eye steak', 'steak', { ...R, servings: 1.1 }), I('Marry Me chicken', 'grilled_chicken_meal', { ...R, servings: 1.2 }),
    I('Mexican omelette with toast and sausages', 'english_breakfast', { ...R, servings: 0.8 }),
    I('Grilled prawns', 'grilled_fish', { ...R, servings: 0.8 }), I('Cheesecake', 'cheesecake', R),
    I('Iced mochachino', 'frappuccino', R)]),

  // ---------------- Blue Area ----------------
  P('zafirellis-isb3', "Zafirelli's Italian", 'Islamabad', 'Blue Area (next to Loafology)', DAWN(1196072), [
    I('Burrata with oven bread', 'mozzarella_sticks', { ...R, servings: 0.7 }),
    I('Margherita pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Double pepperoni and hot honey pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }),
    I('Tandoori prawn pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Potato and truffle pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }),
    I('Spaghetti aglio olio', 'pasta_arrabbiata', R), I('Cacio e pepe', 'creamy_pasta', R)]),
  P('samarkand-isb3', 'Samarkand', 'Islamabad', 'Mezzanine, Hotel Viridi, Blue Area', DAWN(1195463), [
    I('Samsa (1 piece)', 'keema_samosa', { ...R, servings: 1.5 }),
    I('Samarkand plov with mutton shank (per person, dish serves 2)', 'kabuli_pulao', { ...R, servings: 1.2 }),
    I('Laghman (hand-pulled noodles)', 'chow_mein', { ...R, servings: 1.1 }), I('Manti (4)', 'dumplings', { ...R, servings: 1.5 }),
    I('Chuchvara (dumpling soup)', 'dumplings', R)]),
  P('flow-coffee-isb3', 'Flow Specialty Coffee', 'Islamabad', 'Beverly Centre, F-6/1 Blue Area; Allegiance Tower, New Blue Area; Diplomatic Enclave', 'https://pakobserver.net/islamabad-witnesses-flourishing-trend-of-coffee-cafes/', [
    I('V60 pour-over', 'americano', R), I('Iced Spanish latte', 'spanish_latte', R), I('Pineapple-infused brew', 'cold_brew', R),
    I('Flat white', 'flat_white', R), I('Poached eggs with beetroot hummus and beef', 'eggs_benedict', { ...R, servings: 0.9 }),
    I('Grilled sandwich', 'grilled_sandwich', R)], { check: true }),
  P('santorini-isb3', 'Santorini Steak House', 'Islamabad', 'New Blue Area (by Bread Chef)', 'https://www.foodpanda.pk/restaurant/n0c1/santorini-steak-house', [
    I('Santorini special beef steak', 'steak', R), I('Tomahawk steak (per person, shared by 2)', 'steak', { ...R, servings: 1.3 }),
    I('Grilled chicken', 'grilled_chicken_meal', R), I('Beef burger', 'beef_burger', R), I('Panini', 'panini', R),
    I('Big breakfast', 'english_breakfast', R)], { check: true }),
  P('pomodoro-isb3', 'Pomodoro', 'Islamabad', 'Between 14th Street Pizza and China Town', DAWN(1194967), [
    I('Fried fish bites', 'fried_fish', R), I('Buffalo wings', 'wings', R), I('Chicken De La Casa', 'grilled_chicken_meal', R),
    I('Thin-crust Margherita (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Fiery chicken pizza (2 slices)', 'pizza_slice', { ...R, servings: 2 }),
    I('Truffle mushroom pizza (2 slices)', 'cheesy_pizza_slice', { ...R, servings: 2 }), I('Tiramisu', 'tiramisu', R)], { check: true }),

  // ---------------- Hotel restaurants ----------------
  P('nadia-isb3', 'Nadia (Islamabad Marriott)', 'Islamabad', 'Islamabad Marriott Hotel, Aga Khan Rd, Shalimar 5', MARRIOTT, [
    I('Buffet: chicken biryani', 'chicken_biryani', R), I('Buffet: mutton karahi', 'mutton_karahi', R),
    I('Middle Eastern grill plate', 'mixed_grill', R), I('Hummus', 'hummus', R),
    I('Brunch pancakes', 'pancakes', R), I('Dessert: kunafa', 'kunafa', R)], { check: true }),
  P('the-lilly-isb3', 'The Lilly (Islamabad Marriott)', 'Islamabad', 'Islamabad Marriott Hotel, Aga Khan Rd, Shalimar 5', MARRIOTT, [
    I('Peking duck (quarter, with pancakes)', 'roast_chicken', { ...R, servings: 0.8 }),
    I('Wok-seared beef', 'chilli_chicken', { ...R, servings: 1.1 }), I('Steamed dumplings', 'dumplings', R),
    I('Egg fried rice', 'egg_fried_rice', R), I('Hot and sour soup', 'hot_sour_soup', R)], { check: true }),
  P('koh-isb3', 'Koh (Mövenpick)', 'Islamabad', 'Mövenpick Hotel Centaurus, 1 Jinnah Ave, F-8/4', MOV('koh'), [
    I('Dynamite prawns', 'dynamite_shrimp', R), I('Korean wings', 'wings', R), I('Sushi roll (8 pcs)', 'sushi_roll', R),
    I('Lamb ouzi', 'lamb_mandi', R), I('Chicken kabsa', 'chicken_kabsa', R), I('Black pepper chicken', 'chilli_chicken', R),
    I('Chicken biryani', 'chicken_biryani', R), I('Seekh kebab (2)', 'seekh_kebab', { ...R, servings: 2 })], { check: true }),
  P('embers-isb3', 'Embers (Mövenpick)', 'Islamabad', 'Level 20, Mövenpick Hotel Centaurus, F-8/4', MOV('embers'), [
    I('Dry-aged steak', 'steak', R), I('Beef short ribs', 'steak', { ...R, servings: 1.2 }), I('Grilled seafood', 'grilled_fish', R),
    I('Butternut cream soup', 'cream_soup', R), I('Slow-cooked chicken', 'roast_chicken', { ...R, servings: 0.7 }),
    I('Confit beef chuck with potato mousseline', 'lamb_shank', { ...R, servings: 0.9 }),
    I('Chocolate mousse', 'lava_cake', { ...R, servings: 0.8 })]),
  P('zen-asia-isb3', 'Zen Asia (Mövenpick)', 'Islamabad', '21st floor, Mövenpick Hotel Centaurus, F-8/4', MOV('zen-asia'), [
    I('Thai green curry', 'thai_green_curry', R), I('Sushi roll (8 pcs)', 'sushi_roll', R),
    I('Chicken stir-fry', 'chilli_chicken', R), I('Egg fried rice', 'egg_fried_rice', R),
    I('Pad Thai', 'pad_thai', R)], { check: true }),
  P('desert-rose-isb3', 'Desert Rose (Mövenpick)', 'Islamabad', 'Mövenpick Hotel Centaurus, F-8/4', MOV('desert-rose'), [
    I('Hummus with pita', 'hummus', R), I('Baba ganoush', 'mutabbal', R), I('Tabbouleh', 'tabbouleh', R),
    I('Fattoush', 'fattoush', R), I('Shish tawook', 'shish_tawook', R), I('Mixed grill', 'mixed_grill', R)], { check: true }),
];
