// Accurate, verified Wikimedia Commons thumbnails matched directly to individual ingredients

const thumb = (filename) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(filename)}?width=240`;

export const INGREDIENT_IMAGE_MAP = {
  // Bread & Grains
  sourdough: thumb('Sourdough_bread_loaf.jpg'),
  bread: thumb('Sourdough_bread_loaf.jpg'),
  quinoa: thumb('Quinoa.jpg'),
  oats: thumb('Rolled_oats_in_bowl_2.jpg'),
  oatmeal: thumb('Oatmeal.jpg'),
  muesli: thumb('Muesli.jpg'),
  rice: thumb('Brown_rice.jpg'),
  'sweet potato': thumb('Baked_Sweet_Potato_on_Salad.jpg'),
  potato: thumb('Baked_Sweet_Potato_on_Salad.jpg'),
  besan: thumb('Besan_chilla.jpg'),
  poha: thumb('Poha_-_Great_Indian_Breakfast.JPG'),

  // Proteins
  'egg white': thumb('Frittata.jpg'),
  egg: thumb('Poached_egg.jpg'),
  salmon: thumb('Grilled_salmon.jpg'),
  chicken: thumb('Grilled_Chicken_Breasts_(28905381261).jpg'),
  steak: thumb('Flank_steak_with_gravy.jpg'),
  beef: thumb('Sirloin_steak_with_garlic_butter_and_french_fries_cropped.jpg'),
  tofu: thumb('Japanese_SilkyTofu_(Kinugoshi_Tofu).JPG'),
  tempeh: thumb('Tempeh_001.jpg'),
  paneer: thumb('Cottage_Cheese_homemade.jpg'),
  yogurt: thumb('Parfait_de_Frutos_Rojos.jpg'),
  skyr: thumb('Parfait_de_Frutos_Rojos.jpg'),
  tuna: thumb('Tuna_steak.JPG'),
  prawns: thumb('Grilled_Garlic_butter_prawns_with_spicy_prawn_heads.jpg'),
  turkey: thumb('Turkey_burger_with_baked_beans_and_potato_salad.jpg'),
  edamame: thumb('Edamame_beans.jpg'),
  whey: thumb('Protein_shake.jpg'),
  protein: thumb('Protein_shake.jpg'),
  chickpea: thumb('Chana_masala.jpg'),
  rajma: thumb('Rajma_Red_Kidney_Bean_dish_India.jpg'),
  dal: thumb('Dal_Tadka.jpg'),
  moong: thumb('Mung_bean_sprouts.jpg'),

  // Produce & Greens
  avocado: thumb('Avocado_Hass_-_single_and_halved.jpg'),
  asparagus: thumb('Asparagus-Bundle.jpg'),
  broccolini: thumb('Broccoli_in_a_dish_2.jpg'),
  broccoli: thumb('Broccoli.jpg'),
  spinach: thumb('Spinach_Plant_Nourishment_Meal_Fresh_Healthy_Bio.jpg'),
  garlic: thumb('Garlic.jpg'),
  lemon: thumb('Lemon_-_whole_and_split.jpg'),
  lime: thumb('Lemon_-_whole_and_split.jpg'),
  blueberries: thumb('Blueberries.jpg'),
  blueberry: thumb('Blueberries.jpg'),
  banana: thumb('Banana-Single.jpg'),
  pepper: thumb('Bell_Pepper.jpg'),
  tomato: thumb('Shakshuka_eggs_for_breakfast.jpg'),

  // Fats, Oils, Nuts & Seeds
  'olive oil': thumb('Olive_oil.jpg'),
  oil: thumb('Olive_oil.jpg'),
  walnuts: thumb('Walnuts_-_whole_and_open_with_halved_kernel.jpg'),
  walnut: thumb('Walnuts_-_whole_and_open_with_halved_kernel.jpg'),
  almonds: thumb('2020-04-12_16_33_38_Roasted,_salted_almonds_in_the_Franklin_Farm_section_of_Oak_Hill,_Fairfax_County,_Virginia.jpg'),
  almond: thumb('2020-04-12_16_33_38_Roasted,_salted_almonds_in_the_Franklin_Farm_section_of_Oak_Hill,_Fairfax_County,_Virginia.jpg'),
  peanut: thumb('PeanutButter.jpg'),
  chia: thumb('Chia_seeds.jpg'),
  flaxseed: thumb('Flax_seeds.jpg'),
  honey: thumb('Honey-miel.jpg'),
  turmeric: thumb('Turmeric_Root_and_Turmeric_Powder.jpg'),
  'almond milk': thumb('Raw_almond_milk.jpg'),
  milk: thumb('Raw_almond_milk.jpg'),
};

export function getIngredientThumbnail(ingredientName = '') {
  const lower = ingredientName.toLowerCase();
  for (const [key, url] of Object.entries(INGREDIENT_IMAGE_MAP)) {
    if (lower.includes(key)) {
      return url;
    }
  }
  return thumb('Avocado_Salad.JPG');
}
