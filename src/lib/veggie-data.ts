import tuscanKaleImg from "@/assets/products/tuscan-kale.jpg";
import heirloomTomatoesImg from "@/assets/products/heirloom-tomatoes.jpg";
import rainbowCarrotsImg from "@/assets/products/rainbow-carrots.jpg";
import hassAvocadoImg from "@/assets/products/hass-avocado.jpg";
import wildStrawberriesImg from "@/assets/products/wild-strawberries.jpg";
import sweetBasilImg from "@/assets/products/sweet-basil.jpg";
import redRadishImg from "@/assets/products/red-radish.jpg";
import purpleBroccoliImg from "@/assets/products/purple-broccoli.jpg";
import babySpinachImg from "@/assets/products/baby-spinach.jpg";
import romaineLettuceImg from "@/assets/products/romaine-lettuce.jpg";
import goldenBeetrootImg from "@/assets/products/golden-beetroot.jpg";
import butternutSquashImg from "@/assets/products/butternut-squash.jpg";
import sweetCornImg from "@/assets/products/sweet-corn.jpg";
import organicCauliflowerImg from "@/assets/products/organic-cauliflower.jpg";
import organicCucumberImg from "@/assets/products/organic-cucumber.jpg";
import dragonFruitImg from "@/assets/products/dragon-fruit.jpg";
import artichokeImg from "@/assets/products/artichoke.jpg";
import blueberriesImg from "@/assets/products/blueberries.jpg";
import alphonsoMangoImg from "@/assets/products/alphonso-mango.jpg";
import freshMintImg from "@/assets/products/fresh-mint.jpg";
import rosemaryImg from "@/assets/products/rosemary.jpg";
import redOnionImg from "@/assets/products/red-onion.jpg";
import garlicBulbImg from "@/assets/products/garlic-bulb.jpg";
import gingerRootImg from "@/assets/products/ginger-root.jpg";
import catLeafyImg from "@/assets/categories/leafy.jpg";
import catRootImg from "@/assets/categories/root.jpg";
import catSeasonalImg from "@/assets/categories/seasonal.jpg";
import catOrganicImg from "@/assets/categories/organic.jpg";
import catExoticImg from "@/assets/categories/exotic.jpg";
import catFruitsImg from "@/assets/categories/fruits.jpg";
import catHerbsImg from "@/assets/categories/herbs.jpg";
import catEssentialsImg from "@/assets/categories/essentials.jpg";

export type Nutrient = { label: string; value: number; unit: string };

export type Product = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  price: number;
  defaultWeight: number;
  weights: number[];
  unit?: string;
  emoji: string;
  image: string;
  color: string;
  origin: string;
  shelfLife: string;
  storage: string;
  organic?: boolean;
  bestSeller?: boolean;
  seasonal?: boolean;
  rating: number;
  reviews: number;
  nutrition: Nutrient[];
  benefits: string[];
  cookingTips: string[];
};

export type Category = {
  slug: string;
  name: string;
  short: string;
  emoji: string;
  gradient: string;
  image?: string;
};

export const CATEGORIES: Category[] = [
  { slug: "leafy",      name: "Leafy Greens", short: "Kale, spinach, lettuce",  emoji: "🥬", gradient: "from-emerald-100 to-lime-100", image: catLeafyImg },
  { slug: "root",       name: "Root Crops",   short: "Carrots, beets, radish",  emoji: "🥕", gradient: "from-orange-100 to-amber-100", image: catRootImg },
  { slug: "seasonal",   name: "Seasonal",     short: "Peak of the season",      emoji: "🎃", gradient: "from-amber-100 to-orange-100", image: catSeasonalImg },
  { slug: "organic",    name: "Organic",      short: "Certified organic",       emoji: "🌱", gradient: "from-green-100 to-emerald-100", image: catOrganicImg },
  { slug: "exotic",     name: "Exotic",       short: "Rare varieties",          emoji: "🥭", gradient: "from-pink-100 to-rose-100", image: catExoticImg },
  { slug: "fruits",     name: "Fruits",       short: "Berries, stone fruit",    emoji: "🍓", gradient: "from-rose-100 to-red-100", image: catFruitsImg },
  { slug: "herbs",      name: "Herbs",        short: "Basil, mint, rosemary",   emoji: "🌿", gradient: "from-lime-100 to-emerald-100", image: catHerbsImg },
  { slug: "essentials", name: "Essentials",   short: "Onion, garlic, ginger",   emoji: "🧄", gradient: "from-yellow-50 to-stone-100", image: catEssentialsImg },
];

const n = (label: string, value: number, unit: string): Nutrient => ({ label, value, unit });

export const PRODUCTS: Product[] = [
  // LEAFY GREENS
  {
    slug: "tuscan-kale", name: "Tuscan Lacinato Kale",
    tagline: "Deep, earthy, exceptionally sweet after frost",
    description: "Deep blue-green leaves with an embossed texture. Picked at dawn and immediately chilled to preserve crispness. Perfect for salads, soups, or a quick sauté.",
    category: "leafy", price: 3.2, defaultWeight: 250, weights: [125, 250, 500, 1000],
    emoji: "🥬", image: tuscanKaleImg, color: "from-emerald-50 to-lime-50",
    origin: "Highfield Farm, Devon", shelfLife: "5-7 days refrigerated",
    storage: "Wrap in damp cloth and refrigerate in crisper.",
    organic: true, bestSeller: true, rating: 4.9, reviews: 218,
    nutrition: [n("Calories",49,"kcal"),n("Protein",4.3,"g"),n("Carbs",8.8,"g"),n("Fiber",3.6,"g"),n("Fats",0.9,"g"),n("Sugar",2.3,"g"),n("Vitamin A",500,"µg"),n("Vitamin C",120,"mg"),n("Vitamin K",705,"µg"),n("Calcium",150,"mg"),n("Iron",1.5,"mg"),n("Potassium",491,"mg")],
    benefits: ["Rich in Vitamin K and C","Supports heart health","Anti-inflammatory antioxidants"],
    cookingTips: ["Steam 3–5 min to keep vitamins","Massage with olive oil for salads","Crisp in oven at 180°C"],
  },
  {
    slug: "baby-spinach", name: "Baby Spinach",
    tagline: "Tender, mild, ready to eat",
    description: "Small tender leaves with a delicate sweetness. Triple-washed and ready to toss into salads or wilt into pastas.",
    category: "leafy", price: 2.8, defaultWeight: 200, weights: [100, 200, 400, 800],
    emoji: "🥬", image: babySpinachImg, color: "from-emerald-50 to-lime-50",
    origin: "Glasshouse Kitchen, Sussex", shelfLife: "4-6 days refrigerated",
    storage: "Keep sealed with a paper towel to absorb moisture.",
    organic: true, rating: 4.7, reviews: 142,
    nutrition: [n("Calories",23,"kcal"),n("Protein",2.9,"g"),n("Carbs",3.6,"g"),n("Fiber",2.2,"g"),n("Fats",0.4,"g"),n("Vitamin A",469,"µg"),n("Vitamin C",28,"mg"),n("Vitamin K",483,"µg"),n("Iron",2.7,"mg"),n("Folate",194,"µg")],
    benefits: ["Excellent iron source","High folate for cell health","Great for eye health"],
    cookingTips: ["Wilt with garlic in 30 seconds","Blend into smoothies","Layer raw into sandwiches"],
  },
  {
    slug: "romaine-lettuce", name: "Crisp Romaine Lettuce",
    tagline: "The perfect Caesar-salad crunch",
    description: "Two full heads of tender romaine with a satisfying crunch and slight sweetness. Ideal for salads, wraps, or grilling.",
    category: "leafy", price: 3.4, defaultWeight: 400, weights: [200, 400, 800],
    emoji: "🥗", image: romaineLettuceImg, color: "from-lime-50 to-emerald-50",
    origin: "Highfield Farm, Devon", shelfLife: "7-10 days refrigerated",
    storage: "Store whole in crisper drawer.",
    rating: 4.6, reviews: 98,
    nutrition: [n("Calories",17,"kcal"),n("Protein",1.2,"g"),n("Carbs",3.3,"g"),n("Fiber",2.1,"g"),n("Fats",0.3,"g"),n("Vitamin A",436,"µg"),n("Vitamin K",103,"µg"),n("Folate",136,"µg")],
    benefits: ["Hydrating (95% water)","Rich in Vitamin A","Very low calorie"],
    cookingTips: ["Grill wedges for smoky flavor","Classic Caesar with anchovy","Wrap raw around fillings"],
  },
  // ROOT
  {
    slug: "rainbow-carrots", name: "Rainbow Carrots",
    tagline: "Purple, yellow, white — sweet and crunchy",
    description: "A trio of heritage carrot varieties, harvested young for tenderness. Naturally sweet with a subtle earthy finish. Beautiful roasted or shaved raw.",
    category: "root", price: 3.8, defaultWeight: 500, weights: [250, 500, 1000, 2000],
    emoji: "🥕", image: rainbowCarrotsImg, color: "from-orange-50 to-amber-50",
    origin: "Rootwell Cooperative, Norfolk", shelfLife: "2 weeks refrigerated",
    storage: "Remove tops, store in perforated bag in crisper.",
    organic: true, rating: 4.7, reviews: 156,
    nutrition: [n("Calories",41,"kcal"),n("Protein",0.9,"g"),n("Carbs",9.6,"g"),n("Fiber",2.8,"g"),n("Fats",0.2,"g"),n("Sugar",4.7,"g"),n("Vitamin A",835,"µg"),n("Vitamin K",13.2,"µg"),n("Potassium",320,"mg")],
    benefits: ["Vision & eye health","Rich in beta-carotene","Great fiber source"],
    cookingTips: ["Roast whole with thyme","Shave raw into salads","Glaze with honey & butter"],
  },
  {
    slug: "red-radish", name: "Heirloom Red Radish",
    tagline: "Crisp, peppery, ready to snack",
    description: "Bunch of small, jewel-red radishes with tender tops still attached. Great raw, roasted or pickled.",
    category: "root", price: 2.9, defaultWeight: 300, weights: [150, 300, 600], unit: "bunch",
    emoji: "🌶️", image: redRadishImg, color: "from-rose-50 to-pink-50",
    origin: "Rootwell Cooperative, Norfolk", shelfLife: "1 week refrigerated",
    storage: "Separate tops, store roots in water in fridge.",
    organic: true, rating: 4.6, reviews: 63,
    nutrition: [n("Calories",16,"kcal"),n("Protein",0.7,"g"),n("Carbs",3.4,"g"),n("Fiber",1.6,"g"),n("Fats",0.1,"g"),n("Vitamin C",14.8,"mg"),n("Potassium",233,"mg"),n("Folate",25,"µg")],
    benefits: ["Low calorie snack","Supports digestion","Vitamin C for immunity"],
    cookingTips: ["Slice into salads","Roast with butter","Quick-pickle with vinegar"],
  },
  {
    slug: "golden-beetroot", name: "Golden Beetroot",
    tagline: "Sweet, earthy, non-staining",
    description: "Sun-yellow heirloom beets with a milder, sweeter flavor than red beets. Roast whole, shave raw, or blend into hummus.",
    category: "root", price: 4.1, defaultWeight: 500, weights: [250, 500, 1000],
    emoji: "🥔", image: goldenBeetrootImg, color: "from-yellow-50 to-amber-50",
    origin: "Rootwell Cooperative, Norfolk", shelfLife: "3 weeks refrigerated",
    storage: "Remove tops, wrap roots in paper.",
    organic: true, rating: 4.8, reviews: 71,
    nutrition: [n("Calories",43,"kcal"),n("Protein",1.6,"g"),n("Carbs",9.6,"g"),n("Fiber",2.8,"g"),n("Fats",0.2,"g"),n("Sugar",6.8,"g"),n("Folate",109,"µg"),n("Manganese",0.3,"mg"),n("Potassium",325,"mg")],
    benefits: ["Supports healthy blood pressure","Rich in folate","Natural nitrates for stamina"],
    cookingTips: ["Roast wrapped in foil","Shave raw into salads","Blend into golden hummus"],
  },
  // SEASONAL
  {
    slug: "heirloom-tomatoes", name: "Heirloom Tomatoes",
    tagline: "Vine-ripened, unforgettable summer flavor",
    description: "A mix of red, yellow and striped heirlooms picked at peak ripeness. Complex, slightly sweet and juicy — best simply sliced with sea salt.",
    category: "seasonal", price: 4.5, defaultWeight: 500, weights: [250, 500, 1000, 2000],
    emoji: "🍅", image: heirloomTomatoesImg, color: "from-red-50 to-orange-50",
    origin: "Sunmeadow Growers, Kent", shelfLife: "4-6 days at room temp",
    storage: "Store stem-up at room temperature. Never refrigerate.",
    organic: true, bestSeller: true, seasonal: true, rating: 4.8, reviews: 341,
    nutrition: [n("Calories",18,"kcal"),n("Protein",0.9,"g"),n("Carbs",3.9,"g"),n("Fiber",1.2,"g"),n("Fats",0.2,"g"),n("Sugar",2.6,"g"),n("Vitamin C",14,"mg"),n("Vitamin A",42,"µg"),n("Potassium",237,"mg"),n("Lycopene",2573,"µg")],
    benefits: ["High in lycopene","Supports skin & heart","Naturally low calorie"],
    cookingTips: ["Roast slow for umami depth","Confit in olive oil","Pair with basil & burrata"],
  },
  {
    slug: "butternut-squash", name: "Butternut Squash",
    tagline: "Silky, sweet, autumn's classic",
    description: "A whole butternut with dense, sweet orange flesh. Roast, purée into soup, or cube into risotto.",
    category: "seasonal", price: 3.6, defaultWeight: 1200, weights: [1200, 2000],
    emoji: "🎃", image: butternutSquashImg, color: "from-amber-50 to-orange-50",
    origin: "Sunmeadow Growers, Kent", shelfLife: "1 month cool & dry",
    storage: "Keep at room temperature away from light.",
    seasonal: true, rating: 4.7, reviews: 112,
    nutrition: [n("Calories",45,"kcal"),n("Protein",1,"g"),n("Carbs",11.7,"g"),n("Fiber",2,"g"),n("Fats",0.1,"g"),n("Sugar",2.2,"g"),n("Vitamin A",532,"µg"),n("Vitamin C",21,"mg"),n("Potassium",352,"mg")],
    benefits: ["Excellent Vitamin A","Supports immunity","Sustaining complex carbs"],
    cookingTips: ["Roast with sage & butter","Purée into velvety soup","Cube into risotto"],
  },
  {
    slug: "sweet-corn", name: "Sweet Corn Cobs",
    tagline: "Milky-sweet, hours from the field",
    description: "Fresh sweet corn cobs, husk-on, picked in the cool of morning. Boil, grill, or slice off the cob raw.",
    category: "seasonal", price: 3.2, defaultWeight: 600, weights: [300, 600, 1200], unit: "3 cobs",
    emoji: "🌽", image: sweetCornImg, color: "from-yellow-50 to-amber-50",
    origin: "Sunmeadow Growers, Kent", shelfLife: "3 days refrigerated",
    storage: "Refrigerate in husk, eat as fresh as possible.",
    seasonal: true, bestSeller: true, rating: 4.9, reviews: 187,
    nutrition: [n("Calories",86,"kcal"),n("Protein",3.3,"g"),n("Carbs",19,"g"),n("Fiber",2.7,"g"),n("Fats",1.4,"g"),n("Sugar",3.2,"g"),n("Vitamin C",6.8,"mg"),n("Folate",42,"µg"),n("Magnesium",37,"mg")],
    benefits: ["Whole-grain fiber","Rich in antioxidants","Naturally gluten-free"],
    cookingTips: ["Grill directly over flame","Boil 4 min with butter","Char and slice into salads"],
  },
  // ORGANIC
  {
    slug: "purple-broccoli", name: "Purple Sprouting Broccoli",
    tagline: "Delicate, tender, nutty",
    description: "Slender purple florets on tender stems — sweeter and more delicate than standard broccoli. Perfect for a quick blanch.",
    category: "organic", price: 4.2, defaultWeight: 300, weights: [150, 300, 600],
    emoji: "🥦", image: purpleBroccoliImg, color: "from-purple-50 to-violet-50",
    origin: "Highfield Farm, Devon", shelfLife: "5 days refrigerated",
    storage: "Keep loose in fridge, use within a week.",
    organic: true, seasonal: true, rating: 4.8, reviews: 91,
    nutrition: [n("Calories",34,"kcal"),n("Protein",2.8,"g"),n("Carbs",6.6,"g"),n("Fiber",2.6,"g"),n("Fats",0.4,"g"),n("Vitamin C",89,"mg"),n("Vitamin K",102,"µg"),n("Folate",63,"µg")],
    benefits: ["Excellent Vitamin C","Sulforaphane antioxidants","Great for gut health"],
    cookingTips: ["Blanch 2 min then shock","Char in a hot pan with garlic","Toss with lemon & chili"],
  },
  {
    slug: "organic-cauliflower", name: "Organic Cauliflower",
    tagline: "Tight, snowy, versatile head",
    description: "A dense, snow-white head of certified organic cauliflower. Roast whole, rice it, or steam and purée.",
    category: "organic", price: 3.5, defaultWeight: 800, weights: [800, 1500],
    emoji: "🥦", image: organicCauliflowerImg, color: "from-stone-50 to-emerald-50",
    origin: "Highfield Farm, Devon", shelfLife: "1 week refrigerated",
    storage: "Store stem-down in crisper.",
    organic: true, rating: 4.6, reviews: 84,
    nutrition: [n("Calories",25,"kcal"),n("Protein",1.9,"g"),n("Carbs",5,"g"),n("Fiber",2,"g"),n("Fats",0.3,"g"),n("Vitamin C",48.2,"mg"),n("Vitamin K",15.5,"µg"),n("Folate",57,"µg")],
    benefits: ["Low-carb rice alternative","Rich in Vitamin C","Supports detoxification"],
    cookingTips: ["Roast whole with tahini","Rice in food processor","Steam & purée as mash"],
  },
  {
    slug: "organic-cucumber", name: "Organic Cucumber",
    tagline: "Cool, crisp, hydrating",
    description: "Long green cucumbers with thin edible skin and few seeds. Perfect for salads, sandwiches, and infused water.",
    category: "organic", price: 2.4, defaultWeight: 500, weights: [250, 500, 1000],
    emoji: "🥒", image: organicCucumberImg, color: "from-green-50 to-emerald-50",
    origin: "Glasshouse Kitchen, Sussex", shelfLife: "1 week refrigerated",
    storage: "Store in crisper, away from ethylene fruits.",
    organic: true, rating: 4.5, reviews: 76,
    nutrition: [n("Calories",16,"kcal"),n("Protein",0.7,"g"),n("Carbs",3.6,"g"),n("Fiber",0.5,"g"),n("Fats",0.1,"g"),n("Vitamin K",16.4,"µg"),n("Potassium",147,"mg")],
    benefits: ["95% hydrating water","Cooling & alkaline","Very low calorie"],
    cookingTips: ["Salt & drain for tzatziki","Ribbon into salads","Infuse into water with mint"],
  },
  // EXOTIC
  {
    slug: "hass-avocado", name: "Hass Avocado",
    tagline: "Creamy, ready-to-eat, hand-picked ripe",
    description: "Two perfectly ripe Hass avocados — buttery texture and a rich nutty flavor. Every one is squeeze-tested before it ships.",
    category: "exotic", price: 5.2, defaultWeight: 400, weights: [200, 400, 800],
    emoji: "🥑", image: hassAvocadoImg, color: "from-lime-50 to-green-50",
    origin: "Verde Orchards, Andalusia", shelfLife: "3-4 days once ripe",
    storage: "Refrigerate once ripe. Keep whole until using.",
    bestSeller: true, rating: 5.0, reviews: 502,
    nutrition: [n("Calories",160,"kcal"),n("Protein",2,"g"),n("Carbs",8.5,"g"),n("Fiber",6.7,"g"),n("Fats",14.7,"g"),n("Sugar",0.7,"g"),n("Potassium",485,"mg"),n("Vitamin K",21,"µg"),n("Folate",81,"µg")],
    benefits: ["Heart-healthy monounsaturated fats","High fiber","Rich in potassium"],
    cookingTips: ["Smash on sourdough with chili","Blend into dressings","Grill halves for a smoky twist"],
  },
  {
    slug: "dragon-fruit", name: "Pink Dragon Fruit",
    tagline: "Vivid, floral, otherworldly",
    description: "Bright pink-skinned dragon fruit with speckled white flesh and a mildly sweet floral taste. Beautiful on breakfast bowls and smoothies.",
    category: "exotic", price: 6.8, defaultWeight: 500, weights: [250, 500, 1000], unit: "2 fruits",
    emoji: "🐉", image: dragonFruitImg, color: "from-pink-50 to-rose-50",
    origin: "Tropicana Farms, Vietnam", shelfLife: "5 days refrigerated",
    storage: "Refrigerate whole, eat within a week.",
    rating: 4.7, reviews: 118,
    nutrition: [n("Calories",60,"kcal"),n("Protein",1.2,"g"),n("Carbs",13,"g"),n("Fiber",3,"g"),n("Fats",0.4,"g"),n("Sugar",7.7,"g"),n("Vitamin C",3,"mg"),n("Iron",0.7,"mg"),n("Magnesium",18,"mg")],
    benefits: ["Rich in prebiotic fiber","Full of antioxidants","Supports gut health"],
    cookingTips: ["Scoop straight with a spoon","Cube onto smoothie bowls","Blitz into a pink smoothie"],
  },
  {
    slug: "artichoke", name: "Globe Artichokes",
    tagline: "Meaty, earthy, dinner-party ready",
    description: "Fresh green globe artichokes with tight petals. Steam whole and dip in lemon butter, or braise with white wine.",
    category: "exotic", price: 7.5, defaultWeight: 600, weights: [300, 600, 1200], unit: "2 heads",
    emoji: "🌰", image: artichokeImg, color: "from-emerald-50 to-lime-50",
    origin: "Verde Orchards, Andalusia", shelfLife: "5 days refrigerated",
    storage: "Refrigerate in a bag, sprinkle with water.",
    rating: 4.6, reviews: 54,
    nutrition: [n("Calories",47,"kcal"),n("Protein",3.3,"g"),n("Carbs",10.5,"g"),n("Fiber",5.4,"g"),n("Fats",0.2,"g"),n("Vitamin C",7.4,"mg"),n("Vitamin K",14.8,"µg"),n("Folate",68,"µg"),n("Magnesium",60,"mg")],
    benefits: ["Excellent fiber source","Liver-supporting cynarin","Rich in antioxidants"],
    cookingTips: ["Steam 35 min & dip petals","Braise with garlic & wine","Grill halves after boiling"],
  },
  // FRUITS
  {
    slug: "wild-strawberries", name: "Wild Strawberries",
    tagline: "Tiny, intense, unforgettable",
    description: "Delicate wild-variety strawberries with a concentrated floral sweetness. Fragile — best eaten within 48 hours.",
    category: "fruits", price: 6.0, defaultWeight: 250, weights: [125, 250, 500],
    emoji: "🍓", image: wildStrawberriesImg, color: "from-rose-50 to-red-50",
    origin: "Bramble Hill, Somerset", shelfLife: "48 hours refrigerated",
    storage: "Refrigerate, do not wash until eating.",
    organic: true, seasonal: true, rating: 4.7, reviews: 89,
    nutrition: [n("Calories",32,"kcal"),n("Protein",0.7,"g"),n("Carbs",7.7,"g"),n("Fiber",2,"g"),n("Fats",0.3,"g"),n("Sugar",4.9,"g"),n("Vitamin C",58.8,"mg"),n("Manganese",0.4,"mg"),n("Folate",24,"µg")],
    benefits: ["Excellent Vitamin C","Rich in antioxidants","Low glycemic impact"],
    cookingTips: ["Serve simply with cream","Macerate with balsamic","Fold into yogurt"],
  },
  {
    slug: "blueberries", name: "Wild Blueberries",
    tagline: "Deep-blue, antioxidant-packed",
    description: "Small wild-harvested blueberries with intense flavor. Snack fresh, freeze for smoothies, or fold into pancakes.",
    category: "fruits", price: 5.4, defaultWeight: 300, weights: [150, 300, 600],
    emoji: "🫐", image: blueberriesImg, color: "from-blue-50 to-indigo-50",
    origin: "Bramble Hill, Somerset", shelfLife: "1 week refrigerated",
    storage: "Refrigerate, rinse just before eating.",
    organic: true, bestSeller: true, rating: 4.9, reviews: 264,
    nutrition: [n("Calories",57,"kcal"),n("Protein",0.7,"g"),n("Carbs",14.5,"g"),n("Fiber",2.4,"g"),n("Fats",0.3,"g"),n("Sugar",10,"g"),n("Vitamin C",9.7,"mg"),n("Vitamin K",19.3,"µg"),n("Manganese",0.3,"mg")],
    benefits: ["Top-tier antioxidant food","Supports memory & brain","Anti-inflammatory"],
    cookingTips: ["Snack straight from the bowl","Fold into pancakes","Blend into smoothies"],
  },
  {
    slug: "alphonso-mango", name: "Alphonso Mangoes",
    tagline: "The king of mangoes",
    description: "Golden Alphonso mangoes with an intense honey-saffron aroma and buttery flesh. Sunlight in a fruit.",
    category: "fruits", price: 12.0, defaultWeight: 1000, weights: [1000, 2000], unit: "3 fruits",
    emoji: "🥭", image: alphonsoMangoImg, color: "from-yellow-50 to-orange-50",
    origin: "Ratnagiri Orchards, India", shelfLife: "5-7 days at room temp",
    storage: "Ripen at room temperature. Refrigerate when ripe.",
    seasonal: true, bestSeller: true, rating: 5.0, reviews: 412,
    nutrition: [n("Calories",60,"kcal"),n("Protein",0.8,"g"),n("Carbs",15,"g"),n("Fiber",1.6,"g"),n("Fats",0.4,"g"),n("Sugar",13.7,"g"),n("Vitamin C",36.4,"mg"),n("Vitamin A",54,"µg"),n("Folate",43,"µg")],
    benefits: ["Rich in Vitamin C & A","Digestive enzymes","Natural energy boost"],
    cookingTips: ["Slice fresh with lime","Blend into lassi","Fold into sticky rice"],
  },
  // HERBS
  {
    slug: "sweet-basil", name: "Sweet Genovese Basil",
    tagline: "Aromatic, glossy, perfect for pesto",
    description: "Cut-to-order Genovese basil with intensely fragrant, deep-green leaves. Ships with roots intact for extra shelf life.",
    category: "herbs", price: 2.5, defaultWeight: 60, weights: [30, 60, 120], unit: "bunch",
    emoji: "🌿", image: sweetBasilImg, color: "from-green-50 to-emerald-50",
    origin: "Glasshouse Kitchen, Sussex", shelfLife: "5 days at room temp",
    storage: "Keep in a glass of water, out of direct sun.",
    organic: true, rating: 4.9, reviews: 74,
    nutrition: [n("Calories",23,"kcal"),n("Protein",3.2,"g"),n("Carbs",2.6,"g"),n("Fiber",1.6,"g"),n("Fats",0.6,"g"),n("Vitamin K",414,"µg"),n("Vitamin A",264,"µg"),n("Iron",3.2,"mg")],
    benefits: ["High in Vitamin K","Antibacterial essential oils","Aids digestion"],
    cookingTips: ["Add off-heat to preserve aroma","Blitz with pine nuts for pesto","Tear, don't chop"],
  },
  {
    slug: "fresh-mint", name: "Fresh Garden Mint",
    tagline: "Bright, cooling, kitchen essential",
    description: "Fragrant peppermint bunches, ideal for teas, cocktails, yogurt sauces, and Middle Eastern cooking.",
    category: "herbs", price: 1.8, defaultWeight: 50, weights: [25, 50, 100], unit: "bunch",
    emoji: "🌱", image: freshMintImg, color: "from-lime-50 to-emerald-50",
    origin: "Glasshouse Kitchen, Sussex", shelfLife: "5 days refrigerated",
    storage: "Stand in water like flowers, cover loosely.",
    organic: true, rating: 4.8, reviews: 61,
    nutrition: [n("Calories",44,"kcal"),n("Protein",3.3,"g"),n("Carbs",8.4,"g"),n("Fiber",6.8,"g"),n("Fats",0.7,"g"),n("Vitamin A",212,"µg"),n("Iron",5.1,"mg"),n("Manganese",1.1,"mg")],
    benefits: ["Soothes digestion","Freshens breath naturally","Rich in antioxidants"],
    cookingTips: ["Muddle into cocktails","Stir into yogurt sauces","Brew with hot water for tea"],
  },
  {
    slug: "rosemary", name: "Fresh Rosemary",
    tagline: "Piney, resinous, roasting essential",
    description: "Sturdy rosemary sprigs with vibrant needles. Perfect for roasted meats, potatoes, and infused oils.",
    category: "herbs", price: 2.2, defaultWeight: 40, weights: [20, 40, 80], unit: "bunch",
    emoji: "🌲", image: rosemaryImg, color: "from-emerald-50 to-green-50",
    origin: "Verde Orchards, Andalusia", shelfLife: "2 weeks refrigerated",
    storage: "Wrap in damp paper, refrigerate.",
    organic: true, rating: 4.7, reviews: 48,
    nutrition: [n("Calories",131,"kcal"),n("Protein",3.3,"g"),n("Carbs",20.7,"g"),n("Fiber",14.1,"g"),n("Fats",5.9,"g"),n("Vitamin A",146,"µg"),n("Calcium",317,"mg"),n("Iron",6.6,"mg")],
    benefits: ["Rich in antioxidants","Supports memory & focus","Anti-inflammatory"],
    cookingTips: ["Roast with lamb & garlic","Infuse into olive oil","Skewer meats on sprigs"],
  },
  // ESSENTIALS
  {
    slug: "red-onion", name: "Red Onions",
    tagline: "Sharp, sweet, kitchen workhorse",
    description: "Ruby-purple onions with a mild sweetness raw and a rich savoriness cooked. Everyday essential.",
    category: "essentials", price: 1.8, defaultWeight: 500, weights: [500, 1000, 2000],
    emoji: "🧅", image: redOnionImg, color: "from-purple-50 to-pink-50",
    origin: "Rootwell Cooperative, Norfolk", shelfLife: "1 month cool & dry",
    storage: "Store in a cool, dark, ventilated place.",
    rating: 4.6, reviews: 132,
    nutrition: [n("Calories",40,"kcal"),n("Protein",1.1,"g"),n("Carbs",9.3,"g"),n("Fiber",1.7,"g"),n("Fats",0.1,"g"),n("Sugar",4.2,"g"),n("Vitamin C",7.4,"mg"),n("Folate",19,"µg"),n("Potassium",146,"mg")],
    benefits: ["Quercetin antioxidants","Supports heart health","Natural prebiotic"],
    cookingTips: ["Pickle in vinegar for tacos","Caramelize slow for sweetness","Slice raw over salads"],
  },
  {
    slug: "garlic-bulb", name: "Fresh Garlic Bulbs",
    tagline: "Pungent, aromatic, indispensable",
    description: "Plump garlic bulbs with tight papery skins and firm, aromatic cloves. Foundation of great cooking.",
    category: "essentials", price: 2.4, defaultWeight: 200, weights: [100, 200, 400], unit: "4 bulbs",
    emoji: "🧄", image: garlicBulbImg, color: "from-yellow-50 to-stone-100",
    origin: "Verde Orchards, Andalusia", shelfLife: "2 months cool & dry",
    storage: "Store in a ventilated basket, out of the fridge.",
    bestSeller: true, rating: 4.9, reviews: 298,
    nutrition: [n("Calories",149,"kcal"),n("Protein",6.4,"g"),n("Carbs",33,"g"),n("Fiber",2.1,"g"),n("Fats",0.5,"g"),n("Vitamin C",31.2,"mg"),n("Vitamin B6",1.2,"mg"),n("Manganese",1.7,"mg"),n("Selenium",14.2,"µg")],
    benefits: ["Supports immune system","Allicin antimicrobial","Heart-supportive"],
    cookingTips: ["Roast whole heads with oil","Smash before mincing","Confit slow in olive oil"],
  },
  {
    slug: "ginger-root", name: "Fresh Ginger Root",
    tagline: "Warming, zingy, essential root",
    description: "Plump, juicy ginger with thin golden skin. Grate into curries, steep for tea, or juice for wellness shots.",
    category: "essentials", price: 3.2, defaultWeight: 250, weights: [125, 250, 500],
    emoji: "🫚", image: gingerRootImg, color: "from-amber-50 to-yellow-50",
    origin: "Tropicana Farms, Vietnam", shelfLife: "3 weeks refrigerated",
    storage: "Refrigerate whole, or freeze for grating.",
    rating: 4.8, reviews: 176,
    nutrition: [n("Calories",80,"kcal"),n("Protein",1.8,"g"),n("Carbs",17.8,"g"),n("Fiber",2,"g"),n("Fats",0.8,"g"),n("Vitamin C",5,"mg"),n("Magnesium",43,"mg"),n("Potassium",415,"mg")],
    benefits: ["Soothes nausea","Anti-inflammatory","Supports circulation"],
    cookingTips: ["Grate into stir-fries","Steep in hot water for tea","Juice for wellness shots"],
  },
];

export const getProduct = (slug: string) => PRODUCTS.find((p) => p.slug === slug);
export const getCategory = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
export const productsByCategory = (slug: string) => PRODUCTS.filter((p) => p.category === slug);

export function scaleNutrition(nutrition: Nutrient[], grams: number): Nutrient[] {
  const factor = grams / 100;
  return nutrition.map((nutrient) => ({ ...nutrient, value: Math.round(nutrient.value * factor * 10) / 10 }));
}

export function formatWeight(g: number): string {
  return g >= 1000 ? `${g / 1000}kg` : `${g}g`;
}

export function priceFor(product: Product, grams: number): number {
  const ratio = grams / product.defaultWeight;
  return Math.round(product.price * INR_RATE * ratio);
}

// Currency: seed prices in USD-ish units, displayed everywhere as INR.
export const INR_RATE = 82;
export function basePriceINR(product: Product): number {
  return Math.round(product.price * INR_RATE);
}
export function formatINR(rupees: number): string {
  return `₹${Math.round(rupees).toLocaleString("en-IN")}`;
}
export const FREE_DELIVERY_THRESHOLD = 499;
export const DELIVERY_FEE = 39;

export function searchProducts(query: string): Product[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: Product[] = [];
  for (let i = 0; i < SEARCH_INDEX.length && out.length < 8; i++) {
    if (SEARCH_INDEX[i].haystack.includes(q)) out.push(SEARCH_INDEX[i].product);
  }
  return out;
}

// Precomputed lowercase haystack + per-field slices per product to avoid re-lowercasing
// and repeated category lookups on every keystroke.
const SEARCH_INDEX: {
  product: Product;
  nameLc: string;
  categoryLc: string;
  categoryNameLc: string;
  haystack: string;
}[] = PRODUCTS.map((p) => {
  const cat = CATEGORIES.find((c) => c.slug === p.category);
  const nameLc = p.name.toLowerCase();
  const categoryLc = p.category.toLowerCase();
  const categoryNameLc = (cat?.name ?? "").toLowerCase();
  return {
    product: p,
    nameLc,
    categoryLc,
    categoryNameLc,
    haystack: `${nameLc} ${p.tagline.toLowerCase()} ${p.description.toLowerCase()} ${categoryLc} ${categoryNameLc}`,
  };
});

// Shared ranked search used by every search UI (header quick search, ⌘K modal, gooey pill).
// Returns products with the field that matched so callers can render highlighted matches.
export type ProductMatchField = "name" | "category" | "description";
export type ProductSearchHit = { product: Product; matchedIn: ProductMatchField };

export function searchProductsRanked(query: string, limit = 8): ProductSearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const nameHits: ProductSearchHit[] = [];
  const catHits: ProductSearchHit[] = [];
  const descHits: ProductSearchHit[] = [];
  for (const entry of SEARCH_INDEX) {
    if (entry.nameLc.includes(q)) {
      nameHits.push({ product: entry.product, matchedIn: "name" });
      continue;
    }
    if (entry.categoryLc.includes(q) || entry.categoryNameLc.includes(q)) {
      catHits.push({ product: entry.product, matchedIn: "category" });
      continue;
    }
    if (entry.haystack.includes(q)) {
      descHits.push({ product: entry.product, matchedIn: "description" });
    }
  }
  return [...nameHits, ...catHits, ...descHits].slice(0, limit);
}

// Precomputed homepage slices — avoid re-filtering PRODUCTS on every render.
export const BESTSELLERS: Product[] = PRODUCTS.filter((p) => p.bestSeller).slice(0, 8);
export const SEASONAL_PICKS: Product[] = PRODUCTS.filter((p) => p.seasonal).slice(0, 4);