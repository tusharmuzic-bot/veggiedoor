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

export type Nutrient = { label: string; value: number; unit: string };

export type Product = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string; // slug
  price: number; // per unit price (per default weight)
  defaultWeight: number; // grams
  weights: number[]; // grams
  unit?: string; // e.g. "bunch", "pack"
  emoji: string;
  image: string;
  color: string; // tailwind bg
  origin: string;
  shelfLife: string;
  storage: string;
  organic?: boolean;
  bestSeller?: boolean;
  seasonal?: boolean;
  rating: number;
  reviews: number;
  // Nutrition per 100g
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
};

export const CATEGORIES: Category[] = [
  { slug: "leafy",     name: "Leafy Greens",  short: "Kale, spinach, lettuce", emoji: "🥬", gradient: "from-emerald-100 to-lime-100" },
  { slug: "root",      name: "Root Crops",    short: "Carrots, beets, radish", emoji: "🥕", gradient: "from-orange-100 to-amber-100" },
  { slug: "seasonal",  name: "Seasonal",      short: "Peak of the season",     emoji: "🎃", gradient: "from-amber-100 to-orange-100" },
  { slug: "organic",   name: "Organic",       short: "Certified organic",      emoji: "🌱", gradient: "from-green-100 to-emerald-100" },
  { slug: "exotic",    name: "Exotic",        short: "Rare varieties",         emoji: "🥭", gradient: "from-pink-100 to-rose-100" },
  { slug: "fruits",    name: "Fruits",        short: "Berries, stone fruit",   emoji: "🍓", gradient: "from-rose-100 to-red-100" },
  { slug: "herbs",     name: "Herbs",         short: "Basil, mint, rosemary",  emoji: "🌿", gradient: "from-lime-100 to-emerald-100" },
  { slug: "essentials",name: "Essentials",    short: "Onion, garlic, ginger",  emoji: "🧄", gradient: "from-yellow-50 to-stone-100" },
];

const n = (label: string, value: number, unit: string): Nutrient => ({ label, value, unit });

export const PRODUCTS: Product[] = [
  {
    slug: "tuscan-kale",
    name: "Tuscan Lacinato Kale",
    tagline: "Deep, earthy, exceptionally sweet after frost",
    description:
      "Deep blue-green leaves with an embossed texture. Picked at dawn and immediately chilled to preserve crispness. Perfect for salads, soups, or a quick sauté.",
    category: "leafy",
    price: 3.2, defaultWeight: 250, weights: [125, 250, 500, 1000],
    emoji: "🥬", color: "from-emerald-50 to-lime-50",
    origin: "Highfield Farm, Devon", shelfLife: "5-7 days refrigerated",
    storage: "Wrap in damp cloth and refrigerate in crisper.",
    organic: true, bestSeller: true, seasonal: false, rating: 4.9, reviews: 218,
    nutrition: [
      n("Calories", 49, "kcal"), n("Protein", 4.3, "g"), n("Carbs", 8.8, "g"),
      n("Fiber", 3.6, "g"), n("Fats", 0.9, "g"), n("Sugar", 2.3, "g"),
      n("Vitamin A", 500, "µg"), n("Vitamin C", 120, "mg"), n("Vitamin K", 705, "µg"),
      n("Calcium", 150, "mg"), n("Iron", 1.5, "mg"), n("Potassium", 491, "mg"),
    ],
    benefits: ["Rich in Vitamin K and C", "Supports heart health", "Anti-inflammatory antioxidants"],
    cookingTips: ["Steam 3–5 min to keep vitamins", "Massage with olive oil for salads", "Crisp in oven at 180°C"],
  },
  {
    slug: "heirloom-tomatoes",
    name: "Heirloom Tomatoes",
    tagline: "Vine-ripened, unforgettable summer flavor",
    description:
      "A mix of red, yellow and striped heirlooms picked at peak ripeness. Complex, slightly sweet and juicy — best simply sliced with sea salt.",
    category: "seasonal",
    price: 4.5, defaultWeight: 500, weights: [250, 500, 1000, 2000],
    emoji: "🍅", color: "from-red-50 to-orange-50",
    origin: "Sunmeadow Growers, Kent", shelfLife: "4-6 days at room temp",
    storage: "Store stem-up at room temperature. Never refrigerate.",
    organic: true, bestSeller: true, seasonal: true, rating: 4.8, reviews: 341,
    nutrition: [
      n("Calories", 18, "kcal"), n("Protein", 0.9, "g"), n("Carbs", 3.9, "g"),
      n("Fiber", 1.2, "g"), n("Fats", 0.2, "g"), n("Sugar", 2.6, "g"),
      n("Vitamin C", 14, "mg"), n("Vitamin A", 42, "µg"), n("Potassium", 237, "mg"),
      n("Lycopene", 2573, "µg"),
    ],
    benefits: ["High in lycopene", "Supports skin & heart", "Naturally low calorie"],
    cookingTips: ["Roast slow for umami depth", "Confit in olive oil", "Pair with basil & burrata"],
  },
  {
    slug: "rainbow-carrots",
    name: "Rainbow Carrots",
    tagline: "Purple, yellow, white — sweet and crunchy",
    description:
      "A trio of heritage carrot varieties, harvested young for tenderness. Naturally sweet with a subtle earthy finish. Beautiful roasted or shaved raw.",
    category: "root",
    price: 3.8, defaultWeight: 500, weights: [250, 500, 1000, 2000],
    emoji: "🥕", color: "from-orange-50 to-amber-50",
    origin: "Rootwell Cooperative, Norfolk", shelfLife: "2 weeks refrigerated",
    storage: "Remove tops, store in perforated bag in crisper.",
    organic: true, bestSeller: false, seasonal: false, rating: 4.7, reviews: 156,
    nutrition: [
      n("Calories", 41, "kcal"), n("Protein", 0.9, "g"), n("Carbs", 9.6, "g"),
      n("Fiber", 2.8, "g"), n("Fats", 0.2, "g"), n("Sugar", 4.7, "g"),
      n("Vitamin A", 835, "µg"), n("Vitamin K", 13.2, "µg"), n("Potassium", 320, "mg"),
    ],
    benefits: ["Vision & eye health", "Rich in beta-carotene", "Great fiber source"],
    cookingTips: ["Roast whole with thyme", "Shave raw into salads", "Glaze with honey & butter"],
  },
  {
    slug: "hass-avocado",
    name: "Hass Avocado",
    tagline: "Creamy, ready-to-eat, hand-picked ripe",
    description:
      "Two perfectly ripe Hass avocados — buttery texture and a rich nutty flavor. Every one is squeeze-tested before it ships.",
    category: "exotic",
    price: 5.2, defaultWeight: 400, weights: [200, 400, 800],
    emoji: "🥑", color: "from-lime-50 to-green-50",
    origin: "Verde Orchards, Andalusia", shelfLife: "3-4 days once ripe",
    storage: "Refrigerate once ripe. Keep whole until using.",
    organic: false, bestSeller: true, seasonal: false, rating: 5.0, reviews: 502,
    nutrition: [
      n("Calories", 160, "kcal"), n("Protein", 2, "g"), n("Carbs", 8.5, "g"),
      n("Fiber", 6.7, "g"), n("Fats", 14.7, "g"), n("Sugar", 0.7, "g"),
      n("Potassium", 485, "mg"), n("Vitamin K", 21, "µg"), n("Folate", 81, "µg"),
    ],
    benefits: ["Heart-healthy monounsaturated fats", "High fiber", "Rich in potassium"],
    cookingTips: ["Smash on sourdough with chili", "Blend into dressings", "Grill halves for a smoky twist"],
  },
  {
    slug: "wild-strawberries",
    name: "Wild Strawberries",
    tagline: "Tiny, intense, unforgettable",
    description:
      "Delicate wild-variety strawberries with a concentrated floral sweetness. Fragile — best eaten within 48 hours.",
    category: "fruits",
    price: 6.0, defaultWeight: 250, weights: [125, 250, 500],
    emoji: "🍓", color: "from-rose-50 to-red-50",
    origin: "Bramble Hill, Somerset", shelfLife: "48 hours refrigerated",
    storage: "Refrigerate, do not wash until eating.",
    organic: true, bestSeller: false, seasonal: true, rating: 4.7, reviews: 89,
    nutrition: [
      n("Calories", 32, "kcal"), n("Protein", 0.7, "g"), n("Carbs", 7.7, "g"),
      n("Fiber", 2, "g"), n("Fats", 0.3, "g"), n("Sugar", 4.9, "g"),
      n("Vitamin C", 58.8, "mg"), n("Manganese", 0.4, "mg"), n("Folate", 24, "µg"),
    ],
    benefits: ["Excellent Vitamin C", "Rich in antioxidants", "Low glycemic impact"],
    cookingTips: ["Serve simply with cream", "Macerate with balsamic", "Fold into yogurt"],
  },
  {
    slug: "sweet-basil",
    name: "Sweet Genovese Basil",
    tagline: "Aromatic, glossy, perfect for pesto",
    description:
      "Cut-to-order Genovese basil with intensely fragrant, deep-green leaves. Ships with roots intact for extra shelf life.",
    category: "herbs",
    price: 2.5, defaultWeight: 60, weights: [30, 60, 120], unit: "bunch",
    emoji: "🌿", color: "from-green-50 to-emerald-50",
    origin: "Glasshouse Kitchen, Sussex", shelfLife: "5 days at room temp",
    storage: "Keep in a glass of water, out of direct sun.",
    organic: true, bestSeller: false, seasonal: false, rating: 4.9, reviews: 74,
    nutrition: [
      n("Calories", 23, "kcal"), n("Protein", 3.2, "g"), n("Carbs", 2.6, "g"),
      n("Fiber", 1.6, "g"), n("Fats", 0.6, "g"),
      n("Vitamin K", 414, "µg"), n("Vitamin A", 264, "µg"), n("Iron", 3.2, "mg"),
    ],
    benefits: ["High in Vitamin K", "Antibacterial essential oils", "Aids digestion"],
    cookingTips: ["Add off-heat to preserve aroma", "Blitz with pine nuts for pesto", "Tear, don't chop"],
  },
  {
    slug: "red-radish",
    name: "Heirloom Red Radish",
    tagline: "Crisp, peppery, ready to snack",
    description:
      "Bunch of small, jewel-red radishes with tender tops still attached. Great raw, roasted or pickled.",
    category: "root",
    price: 2.9, defaultWeight: 300, weights: [150, 300, 600], unit: "bunch",
    emoji: "🌶️", color: "from-rose-50 to-pink-50",
    origin: "Rootwell Cooperative, Norfolk", shelfLife: "1 week refrigerated",
    storage: "Separate tops, store roots in water in fridge.",
    organic: true, bestSeller: false, seasonal: false, rating: 4.6, reviews: 63,
    nutrition: [
      n("Calories", 16, "kcal"), n("Protein", 0.7, "g"), n("Carbs", 3.4, "g"),
      n("Fiber", 1.6, "g"), n("Fats", 0.1, "g"),
      n("Vitamin C", 14.8, "mg"), n("Potassium", 233, "mg"), n("Folate", 25, "µg"),
    ],
    benefits: ["Low calorie snack", "Supports digestion", "Vitamin C for immunity"],
    cookingTips: ["Slice into salads", "Roast with butter", "Quick-pickle with vinegar"],
  },
  {
    slug: "purple-broccoli",
    name: "Purple Sprouting Broccoli",
    tagline: "Delicate, tender, nutty",
    description:
      "Slender purple florets on tender stems — sweeter and more delicate than standard broccoli. Perfect for a quick blanch.",
    category: "organic",
    price: 4.2, defaultWeight: 300, weights: [150, 300, 600],
    emoji: "🥦", color: "from-purple-50 to-violet-50",
    origin: "Highfield Farm, Devon", shelfLife: "5 days refrigerated",
    storage: "Keep loose in fridge, use within a week.",
    organic: true, bestSeller: false, seasonal: true, rating: 4.8, reviews: 91,
    nutrition: [
      n("Calories", 34, "kcal"), n("Protein", 2.8, "g"), n("Carbs", 6.6, "g"),
      n("Fiber", 2.6, "g"), n("Fats", 0.4, "g"),
      n("Vitamin C", 89, "mg"), n("Vitamin K", 102, "µg"), n("Folate", 63, "µg"),
    ],
    benefits: ["Excellent Vitamin C", "Sulforaphane antioxidants", "Great for gut health"],
    cookingTips: ["Blanch 2 min then shock", "Charred in a hot pan with garlic", "Toss with lemon & chili"],
  },
];

export const getProduct = (slug: string) => PRODUCTS.find((p) => p.slug === slug);
export const getCategory = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
export const productsByCategory = (slug: string) => PRODUCTS.filter((p) => p.category === slug);

export function scaleNutrition(nutrition: Nutrient[], grams: number): Nutrient[] {
  const factor = grams / 100;
  return nutrition.map((n) => ({ ...n, value: Math.round(n.value * factor * 10) / 10 }));
}

export function formatWeight(g: number): string {
  return g >= 1000 ? `${g / 1000}kg` : `${g}g`;
}

export function priceFor(product: Product, grams: number): number {
  const ratio = grams / product.defaultWeight;
  return Math.round(product.price * ratio * 100) / 100;
}