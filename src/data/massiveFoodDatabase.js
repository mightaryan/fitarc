// Curated 100% Unique Whole Foods & Healthy Recipe Catalog (Veg / Non-Veg / Vegan / Eggetarian)
// Every entry owns its distinct, verified real culinary photograph — zero recycled duplicates.

import { RECIPES_CATALOG as CURATED_RECIPES } from './foodData.js';

const commonsThumb = (filename, width = 640) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(filename)}?width=${width}`;

const UNIQUE_FOOD_ITEMS = [
  // --- NON-VEGETARIAN PROTEINS ---
  { name: 'Grilled Chicken Breasts (Charred)', diet: 'nonveg', category: 'lunch', serving: '150g fillet', calories: 247, p: 46, c: 0, f: 5, fib: 0, tag: 'Ultra Lean Protein', file: 'Grilled_Chicken_Breasts_(28905381261).jpg' },
  { name: 'Wild Scottish Salmon Fillet (Grilled)', diet: 'nonveg', category: 'dinner', serving: '160g fillet', calories: 332, p: 34, c: 0, f: 20, fib: 0, tag: 'EPA / DHA Omega-3', file: 'Grilled_salmon.jpg' },
  { name: 'Baked Alaskan Salmon with Dill & Lemon', diet: 'nonveg', category: 'dinner', serving: '150g fillet', calories: 310, p: 32, c: 0, f: 18, fib: 0, tag: 'Rich Fish Oils', file: 'Baked_salmon_with_dill_and_lemon.jpg' },
  { name: 'Grass-Fed Beef Sirloin Steak', diet: 'nonveg', category: 'dinner', serving: '180g cut', calories: 396, p: 48, c: 0, f: 22, fib: 0, tag: 'Heme Iron & Creatine', file: 'Sirloin_steak_with_garlic_butter_and_french_fries_cropped.jpg' },
  { name: 'Seared Yellowfin Tuna Steak', diet: 'nonveg', category: 'lunch', serving: '150g steak', calories: 195, p: 44, c: 0, f: 1.5, fib: 0, tag: 'Pure Lean Marine Protein', file: 'Tuna_steak.JPG' },
  { name: 'Lean Turkey Burger Plate', diet: 'nonveg', category: 'lunch', serving: '210g plate', calories: 315, p: 35, c: 24, f: 11, fib: 5, tag: 'Clean Poultry Cut', file: 'Turkey_burger_with_baked_beans_and_potato_salad.jpg' },
  { name: 'Garlic Herb Grilled Jumbo Prawns', diet: 'nonveg', category: 'dinner', serving: '160g portion', calories: 165, p: 36, c: 2, f: 2.5, fib: 0, tag: 'Low Fat Zinc Boost', file: 'Grilled_Garlic_butter_prawns_with_spicy_prawn_heads.jpg' },
  { name: 'Atlantic Baked Cod Fillet', diet: 'nonveg', category: 'dinner', serving: '180g fillet', calories: 189, p: 41, c: 0, f: 1.5, fib: 0, tag: 'Light White Fish', file: 'Baked_cod_fillet.jpg' },
  { name: 'Lemon Herb Chicken Breast Medallions', diet: 'nonveg', category: 'lunch', serving: '160g portion', calories: 265, p: 44, c: 3, f: 6, fib: 0, tag: 'Citrus Zest Finish', file: 'Chicken_breast_with_lemon_sauce_(17238222455).jpg' },
  { name: 'Smoky Tandoori Charred Chicken', diet: 'nonveg', category: 'dinner', serving: '180g pieces', calories: 280, p: 42, c: 4, f: 9, fib: 1, tag: 'Charcoal Roasted', file: 'Tandoori_chicken_grill.jpg' },
  { name: 'Homestyle Spiced Chicken Curry', diet: 'nonveg', category: 'dinner', serving: '220g bowl', calories: 335, p: 34, c: 12, f: 16, fib: 2, tag: 'Warm Spice Dinner', file: 'Chicken_curry.jpg' },
  { name: 'Garlic Chicken Fillet with Steamed Rice', diet: 'nonveg', category: 'lunch', serving: '260g plate', calories: 410, p: 38, c: 42, f: 8, fib: 2, tag: 'Post-Workout Plate', file: 'Chicken_Fillet_with_Rice_in_Garlic_Sauce.JPG' },

  // --- EGGETARIAN ---
  { name: 'Pasture-Raised Whole Poached Eggs', diet: 'eggetarian', category: 'breakfast', serving: '3 eggs (150g)', calories: 216, p: 18, c: 1.2, f: 15, fib: 0, tag: 'Choline & Vitamin D3', file: 'Poached_egg.jpg' },
  { name: 'Egg White & Vegetable Frittata', diet: 'eggetarian', category: 'breakfast', serving: '210g bake', calories: 165, p: 24, c: 5, f: 4.5, fib: 1.5, tag: 'Fluffy Lean Egg Protein', file: 'Frittata.jpg' },
  { name: 'Egg & Spinach Breakfast Omelet', diet: 'eggetarian', category: 'breakfast', serving: '220g plate', calories: 245, p: 24, c: 4, f: 14, fib: 2, tag: 'High Satiety Omelet', file: 'Egg_and_spinach_breakfast_omelet.jpg' },
  { name: 'Hard-Boiled Whole Eggs', diet: 'eggetarian', category: 'snacks', serving: '2 eggs (100g)', calories: 155, p: 13, c: 1, f: 11, fib: 0, tag: 'Ready Snack Protein', file: 'Boiled_eggs.jpg' },

  // --- VEGETARIAN & VEGAN PROTEINS ---
  { name: 'Silky Japanese Tofu Block', diet: 'vegan', category: 'lunch', serving: '160g block', calories: 145, p: 18, c: 3, f: 6, fib: 1, tag: 'Complete Plant Soy', file: 'Japanese_SilkyTofu_(Kinugoshi_Tofu).JPG' },
  { name: 'Fermented Indonesian Tempeh', diet: 'vegan', category: 'dinner', serving: '150g sliced', calories: 290, p: 31, c: 14, f: 16, fib: 9, tag: 'Probiotic Plant Protein', file: 'Tempeh_001.jpg' },
  { name: 'Grilled Spiced Paneer Tikka', diet: 'veg', category: 'snacks', serving: '150g skewers', calories: 320, p: 26, c: 6, f: 21, fib: 1, tag: 'Slow Digesting Casein', file: 'Paneer_tikka.jpg' },
  { name: 'Fresh Homemade Cottage Paneer', diet: 'veg', category: 'dinner', serving: '150g cubes', calories: 295, p: 27, c: 5, f: 18, fib: 0, tag: 'Clean Home Dairy', file: 'Cottage_Cheese_homemade.jpg' },
  { name: 'High-Protein Soya Granules', diet: 'vegan', category: 'lunch', serving: '60g dry cooked', calories: 207, p: 31, c: 20, f: 0.5, fib: 8, tag: '52% Soy Protein', file: 'Soya_Granules.jpg' },
  { name: 'Steamed Green Edamame Pods', diet: 'vegan', category: 'snacks', serving: '150g cup', calories: 180, p: 17, c: 14, f: 8, fib: 8, tag: 'Folate & Crunch', file: 'Edamame_beans.jpg' },
  { name: 'Savory Herb Seitan Slices', diet: 'vegan', category: 'dinner', serving: '140g seared', calories: 230, p: 44, c: 8, f: 2.5, fib: 1.5, tag: 'Ultra High Vegan Protein', file: 'Seitan_slices_2.jpg' },
  { name: 'Strained Greek Yogurt with Honey', diet: 'veg', category: 'breakfast', serving: '200g bowl', calories: 175, p: 24, c: 14, f: 0.5, fib: 0, tag: 'Creamy Casein', file: 'Greek_yoghurt_with_honey.jpg' },
  { name: 'Roasted Masala Makhana (Foxnuts)', diet: 'veg', category: 'snacks', serving: '40g bowl', calories: 145, p: 4, c: 26, f: 2.5, fib: 3, tag: 'Tea-Time Crunch', file: 'Makhana_(Foxnut)_roasted_with_masala_and_ghee.jpg' },
  { name: 'Crispy Oats & Veggie Dosa', diet: 'vegan', category: 'breakfast', serving: '2 crepes', calories: 260, p: 9, c: 44, f: 5, fib: 6, tag: 'Low-Oil Crisp Swap', file: 'OATS_DOSA_01.JPG' },
  { name: 'Fresh Sprouted Green Moong Salad', diet: 'vegan', category: 'snacks', serving: '150g bowl', calories: 160, p: 12, c: 26, f: 1, fib: 8, tag: 'Live Enzymes', file: 'Mung_bean_sprouts.jpg' },
  { name: 'Creamy Garlic Chickpea Hummus', diet: 'vegan', category: 'snacks', serving: '120g bowl', calories: 215, p: 10, c: 22, f: 11, fib: 7, tag: 'Sesame Tahini Base', file: 'Hummus.jpg' },
  { name: 'Tempered Yellow Moong Dal Tadka', diet: 'vegan', category: 'lunch', serving: '220g bowl', calories: 235, p: 13, c: 34, f: 5, fib: 9, tag: 'Everyday Lentil', file: 'Dal_Tadka.jpg' },
  { name: 'Spiced Red Lentil Soup', diet: 'vegan', category: 'dinner', serving: '260ml bowl', calories: 220, p: 14, c: 34, f: 3, fib: 10, tag: 'Soluble Fiber', file: 'Red_lentil_soup.jpg' },
  { name: 'Sautéed Chilli Paneer Bell Pepper', diet: 'veg', category: 'dinner', serving: '170g portion', calories: 335, p: 23, c: 12, f: 22, fib: 2, tag: 'Savory Stir-Fry', file: 'Paneer_Chilli.jpg' },

  // --- CLEAN GRAINS, HEALTHY FATS & WHOLE PRODUCE ---
  { name: 'Raw Organic Tri-Color Quinoa', diet: 'vegan', category: 'lunch', serving: '150g cooked', calories: 180, p: 6.5, c: 32, f: 2.8, fib: 4.5, tag: 'Complete Amino Seed', file: 'Quinoa.jpg' },
  { name: 'Mediterranean Quinoa Vegetable Salad', diet: 'vegan', category: 'lunch', serving: '220g bowl', calories: 275, p: 10, c: 42, f: 8, fib: 7, tag: 'Colorful Lunch Bowl', file: 'Quinoa_salad_(8625914022).jpg' },
  { name: 'Baked Sweet Potato over Greens', diet: 'vegan', category: 'lunch', serving: '200g plate', calories: 185, p: 4, c: 39, f: 1, fib: 6, tag: 'Low-GI Potassium', file: 'Baked_Sweet_Potato_on_Salad.jpg' },
  { name: 'Dry Whole-Grain Rolled Oats', diet: 'vegan', category: 'breakfast', serving: '60g cup', calories: 228, p: 8.5, c: 39, f: 4.2, fib: 6.5, tag: 'Beta-Glucan Oats', file: 'Rolled_oats_in_bowl_2.jpg' },
  { name: 'Warm Cinnamon Oatmeal Porridge', diet: 'vegan', category: 'breakfast', serving: '240g bowl', calories: 245, p: 9, c: 41, f: 5, fib: 6.5, tag: 'Comfort Morning Fiber', file: 'Oatmeal.jpg' },
  { name: 'Whole-Grain Nut & Berry Muesli', diet: 'vegan', category: 'breakfast', serving: '65g bowl', calories: 255, p: 8, c: 42, f: 6, fib: 7, tag: 'Unrefined Muesli', file: 'Muesli.jpg' },
  { name: 'Steamed Brown Basmati Rice', diet: 'vegan', category: 'dinner', serving: '150g cooked', calories: 172, p: 4, c: 36, f: 1.2, fib: 2.8, tag: 'Whole Bran Grain', file: 'Brown_rice.jpg' },
  { name: 'Artisan Fermented Sourdough Loaf', diet: 'vegan', category: 'breakfast', serving: '80g (2 slices)', calories: 185, p: 7.5, c: 36, f: 1.2, fib: 4.2, tag: 'Natural Fermentation', file: 'Sourdough_bread_loaf.jpg' },
  { name: 'Fresh Hass Avocado (Halved)', diet: 'vegan', category: 'breakfast', serving: '75g half', calories: 120, p: 1.5, c: 6.5, f: 11, fib: 5, tag: 'Monounsaturated Fat', file: 'Avocado_Hass_-_single_and_halved.jpg' },
  { name: 'Fresh Garden Avocado Salad', diet: 'vegan', category: 'lunch', serving: '180g bowl', calories: 215, p: 4, c: 12, f: 18, fib: 8, tag: 'Potassium & Greens', file: 'Avocado_Salad.JPG' },
  { name: 'Raw California Walnut Halves', diet: 'vegan', category: 'snacks', serving: '30g handful', calories: 196, p: 4.5, c: 4, f: 20, fib: 2, tag: 'Plant ALA Omega-3', file: 'Walnuts_-_whole_and_open_with_halved_kernel.jpg' },
  { name: 'Roasted California Almonds', diet: 'vegan', category: 'snacks', serving: '28g (23 nuts)', calories: 162, p: 6, c: 6, f: 14, fib: 3.5, tag: 'Vitamin E & Magnesium', file: '2020-04-12_16_33_38_Roasted,_salted_almonds_in_the_Franklin_Farm_section_of_Oak_Hill,_Fairfax_County,_Virginia.jpg' },
  { name: 'Black Chia Seeds (Fiber Boost)', diet: 'vegan', category: 'breakfast', serving: '20g (2 tbsp)', calories: 98, p: 3.5, c: 8.5, f: 6.2, fib: 7, tag: 'Soluble Gel Fiber', file: 'Chia_seeds.jpg' },
  { name: 'Golden Flaxseeds (Omega Fiber)', diet: 'vegan', category: 'breakfast', serving: '15g tbsp', calories: 80, p: 2.7, c: 4.3, f: 6.3, fib: 4.1, tag: 'Lignan Polyphenols', file: 'Flax_seeds.jpg' },
  { name: 'Cold-Pressed Extra Virgin Olive Oil', diet: 'vegan', category: 'dinner', serving: '15ml tbsp', calories: 124, p: 0, c: 0, f: 14, fib: 0, tag: 'Heart Vessel Shield', file: 'Olive_oil.jpg' },
  { name: 'Natural Roasted Peanut Butter', diet: 'vegan', category: 'snacks', serving: '32g (2 tbsp)', calories: 190, p: 8, c: 6, f: 16, fib: 2.5, tag: 'Unsweetened Spread', file: 'PeanutButter.jpg' },
  { name: 'Roasted Garlic Broccoli Florets Dish', diet: 'vegan', category: 'dinner', serving: '140g dish', calories: 58, p: 4.2, c: 8.5, f: 1.5, fib: 4.8, tag: 'Cruciferous Greens', file: 'Broccoli_in_a_dish_2.jpg' },
  { name: 'Fresh Steamed Broccoli Florets', diet: 'vegan', category: 'dinner', serving: '140g bowl', calories: 48, p: 3.9, c: 9.2, f: 0.5, fib: 3.6, tag: 'Sulforaphane Guard', file: 'Broccoli.jpg' },
  { name: 'Fresh Green Asparagus Spears', diet: 'vegan', category: 'dinner', serving: '100g bundle', calories: 22, p: 2.4, c: 4, f: 0.2, fib: 2.2, tag: 'Folate & Vitamin K', file: 'Asparagus-Bundle.jpg' },
  { name: 'Organic Baby Spinach Leaves', diet: 'vegan', category: 'lunch', serving: '100g bowl', calories: 23, p: 2.9, c: 3.6, f: 0.4, fib: 2.2, tag: 'Dietary Nitrates', file: 'Spinach_Plant_Nourishment_Meal_Fresh_Healthy_Bio.jpg' },
  { name: 'Wild Fresh Blueberries', diet: 'vegan', category: 'snacks', serving: '100g cup', calories: 57, p: 0.7, c: 14.5, f: 0.3, fib: 3.5, tag: 'Anthocyanins', file: 'Blueberries.jpg' },
  { name: 'Cold Whey / Plant Protein Shake', diet: 'veg', category: 'snacks', serving: '350ml shaker', calories: 135, p: 27, c: 3, f: 1.5, fib: 0, tag: 'Post-Workout Shakes', file: 'Protein_shake.jpg' },
];

function buildUniqueFoodCatalog() {
  const seenImages = new Set();
  const catalog = [];

  for (const r of CURATED_RECIPES) {
    seenImages.add(r.image);
    catalog.push({
      ...r,
      name: r.title,
    });
  }

  UNIQUE_FOOD_ITEMS.forEach((item, idx) => {
    const imgUrl = commonsThumb(item.file, 640);
    if (seenImages.has(imgUrl)) return;
    seenImages.add(imgUrl);

    catalog.push({
      id: `food-item-${idx + 1}`,
      title: item.name,
      name: item.name,
      subtitle: `${item.serving} · ${item.tag}`,
      category: item.category,
      diet: item.diet,
      prepTime: '4 min',
      cookTime: item.category === 'snacks' ? '0–5 min' : '10 min',
      difficulty: 'Beginner',
      servings: 1,
      calories: item.calories,
      protein: item.p,
      carbs: item.c,
      fats: item.f,
      fiber: item.fib,
      image: imgUrl,
      tags: [
        item.tag,
        item.diet === 'veg'
          ? 'Vegetarian'
          : item.diet === 'vegan'
            ? '100% Vegan'
            : item.diet === 'eggetarian'
              ? 'Eggetarian'
              : 'Non-Vegetarian',
      ],
      description: `Measured serving of ${item.name.toLowerCase()} (${item.serving}) delivering ${item.p}g protein and ${item.calories} kcal cleanly without hidden sugars.`,
      ingredients: [
        { name: item.name, measurement: item.serving, weightGrams: parseInt(item.serving, 10) || 150, notes: 'Exact portion' },
        { name: 'Pinch Mineral Sea Salt & Herbs', measurement: 'To taste', weightGrams: 2, notes: 'Clean seasoning' },
      ],
      instructions: [
        `Weigh or measure ${item.serving} of ${item.name} calmly for reliable macro tracking.`,
        `Season lightly with fresh garlic, black pepper, or herbs and pair with non-starchy greens.`,
      ],
      chefTips: 'Consistent whole-food portions make daily tracking fast and effortless.',
    });
  });

  return catalog;
}

export const MASSIVE_FOOD_CATALOG = buildUniqueFoodCatalog();

export const DIET_FILTERS = [
  { id: 'all', label: `All Items (${MASSIVE_FOOD_CATALOG.length})`, icon: 'Sparkles' },
  { id: 'veg', label: 'Vegetarian (Veg)', icon: 'Leaf' },
  { id: 'nonveg', label: 'Non-Vegetarian (Non-Veg)', icon: 'Flame' },
  { id: 'vegan', label: '100% Plant Vegan', icon: 'Sprout' },
  { id: 'eggetarian', label: 'Eggetarian', icon: 'Egg' },
  { id: 'high_protein', label: 'High Protein (>30g)', icon: 'ShieldCheck' },
];
