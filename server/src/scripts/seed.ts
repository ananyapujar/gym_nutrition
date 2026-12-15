import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { DietPlan } from '../models/DietPlan.js';
import { Food, type MealCategory } from '../models/Food.js';
import { Meal } from '../models/Meal.js';
import { MealLog } from '../models/MealLog.js';
import { NutritionRecord } from '../models/NutritionRecord.js';
import { User } from '../models/User.js';
import { recalculateDailyNutritionRecord } from '../services/nutritionEngine.service.js';
import {
  calculateAtwaterCalories,
  calculateMifflinStJeorTargets,
  formatDateYYYYMMDD,
  round1,
} from '../utils/nutrition.js';

interface SeedFoodInput {
  name: string;
  brand: string;
  category: MealCategory;
  servingSizeGrams: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  healthScore: number;
  tags: string[];
}

function buildFoodDoc(item: SeedFoodInput, createdBy: unknown) {
  const calories = calculateAtwaterCalories(item.protein, item.carbs, item.fat);
  return {
    name: item.name,
    brand: item.brand,
    category: item.category,
    servingSizeGrams: item.servingSizeGrams,
    nutritionPerServing: {
      calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      fiber: item.fiber,
    },
    healthScore: item.healthScore,
    tags: item.tags,
    imageUrl: '',
    createdBy,
  };
}

const SEED_FOODS: SeedFoodInput[] = [
  // Breakfast (11 items)
  {
    name: 'Egg Whites (Pasteurized Liquid)',
    brand: 'Whole Food',
    category: 'Breakfast',
    servingSizeGrams: 180,
    protein: 20,
    carbs: 1.5,
    fat: 0.3,
    fiber: 0,
    healthScore: 96,
    tags: ['High-Protein', 'Lean & Green', 'Low-Fat', 'Keto'],
  },
  {
    name: 'Whole Pasture-Raised Eggs (3 Large)',
    brand: 'Vital Farms',
    category: 'Breakfast',
    servingSizeGrams: 150,
    protein: 18.9,
    carbs: 1.2,
    fat: 15,
    fiber: 0,
    healthScore: 90,
    tags: ['High-Protein', 'Keto', 'Whole Food'],
  },
  {
    name: '0% Nonfat Greek Yogurt',
    brand: 'Fage Total 0%',
    category: 'Breakfast',
    servingSizeGrams: 200,
    protein: 20,
    carbs: 7.2,
    fat: 0,
    fiber: 0,
    healthScore: 95,
    tags: ['High-Protein', 'Low-Fat', 'Probiotic'],
  },
  {
    name: 'Rolled Steel-Cut Oats (Dry)',
    brand: 'Bob’s Red Mill',
    category: 'Breakfast',
    servingSizeGrams: 80,
    protein: 10.6,
    carbs: 54,
    fat: 5.2,
    fiber: 8,
    healthScore: 92,
    tags: ['Vegan', 'Complex Carbs', 'High-Fiber'],
  },
  {
    name: 'Whey Protein Isolate (Vanilla)',
    brand: 'AetherLabs ISO',
    category: 'Breakfast',
    servingSizeGrams: 32,
    protein: 27,
    carbs: 1.5,
    fat: 0.5,
    fiber: 0,
    healthScore: 91,
    tags: ['High-Protein', 'Fast-Absorbing', 'Low-Carb'],
  },
  {
    name: 'Avocado Sourdough Toast (1 Slice + 1/2 Avocado)',
    brand: 'Artisan Kitchen',
    category: 'Breakfast',
    servingSizeGrams: 145,
    protein: 7.5,
    carbs: 28,
    fat: 11.5,
    fiber: 6.5,
    healthScore: 86,
    tags: ['Vegan', 'Healthy Fats', 'High-Fiber'],
  },
  {
    name: 'Low-Fat Cottage Cheese (1%)',
    brand: 'Good Culture',
    category: 'Breakfast',
    servingSizeGrams: 170,
    protein: 21,
    carbs: 5,
    fat: 2,
    fiber: 0,
    healthScore: 94,
    tags: ['High-Protein', 'Casein-Rich', 'Low-Fat'],
  },
  {
    name: 'Blueberries (Fresh Organic)',
    brand: 'Whole Food',
    category: 'Breakfast',
    servingSizeGrams: 140,
    protein: 1,
    carbs: 20.3,
    fat: 0.5,
    fiber: 3.4,
    healthScore: 97,
    tags: ['Vegan', 'Antioxidant', 'Micronutrient'],
  },
  {
    name: 'Smoked Wild Alaskan Salmon',
    brand: 'Trident',
    category: 'Breakfast',
    servingSizeGrams: 100,
    protein: 22,
    carbs: 0,
    fat: 6,
    fiber: 0,
    healthScore: 93,
    tags: ['High-Protein', 'Omega-3', 'Keto'],
  },
  {
    name: 'Chia Seed Pudding Base (Dry Seeds)',
    brand: 'Navitas',
    category: 'Breakfast',
    servingSizeGrams: 30,
    protein: 5.1,
    carbs: 12.6,
    fat: 9.2,
    fiber: 10.2,
    healthScore: 95,
    tags: ['Vegan', 'High-Fiber', 'Omega-3', 'Keto'],
  },
  {
    name: 'Plant Pea Protein Blend (Chocolate)',
    brand: 'Vega Sport',
    category: 'Breakfast',
    servingSizeGrams: 38,
    protein: 26,
    carbs: 4,
    fat: 2,
    fiber: 2,
    healthScore: 89,
    tags: ['Vegan', 'High-Protein', 'Dairy-Free'],
  },

  // Lunch (12 items)
  {
    name: 'Grilled Skinless Chicken Breast',
    brand: 'Whole Food',
    category: 'Lunch',
    servingSizeGrams: 170,
    protein: 52.7,
    carbs: 0,
    fat: 6.1,
    fiber: 0,
    healthScore: 98,
    tags: ['High-Protein', 'Lean & Green', 'Keto', 'Low-Fat'],
  },
  {
    name: '93% Lean Ground Turkey',
    brand: 'Butterball',
    category: 'Lunch',
    servingSizeGrams: 150,
    protein: 31.5,
    carbs: 0,
    fat: 10.5,
    fiber: 0,
    healthScore: 90,
    tags: ['High-Protein', 'Keto', 'Gluten-Free'],
  },
  {
    name: 'Cooked Jasmine White Rice',
    brand: 'Whole Food',
    category: 'Lunch',
    servingSizeGrams: 180,
    protein: 4.8,
    carbs: 50.4,
    fat: 0.5,
    fiber: 0.7,
    healthScore: 82,
    tags: ['Vegan', 'Clean Carbs', 'Post-Workout'],
  },
  {
    name: 'Cooked Tri-Color Quinoa',
    brand: 'Ancient Harvest',
    category: 'Lunch',
    servingSizeGrams: 185,
    protein: 8.1,
    carbs: 39.4,
    fat: 3.6,
    fiber: 5.2,
    healthScore: 93,
    tags: ['Vegan', 'Complete Protein', 'High-Fiber'],
  },
  {
    name: 'Steamed Broccoli Florets',
    brand: 'Whole Food',
    category: 'Lunch',
    servingSizeGrams: 150,
    protein: 4.2,
    carbs: 10.5,
    fat: 0.6,
    fiber: 4.8,
    healthScore: 99,
    tags: ['Vegan', 'Lean & Green', 'Low-Calorie'],
  },
  {
    name: 'Baked Sweet Potato',
    brand: 'Whole Food',
    category: 'Lunch',
    servingSizeGrams: 200,
    protein: 4,
    carbs: 41.4,
    fat: 0.3,
    fiber: 6.6,
    healthScore: 95,
    tags: ['Vegan', 'Complex Carbs', 'High-Fiber'],
  },
  {
    name: 'Yellowfin Tuna Steak (Seared)',
    brand: 'Whole Food',
    category: 'Lunch',
    servingSizeGrams: 160,
    protein: 46.4,
    carbs: 0,
    fat: 1.6,
    fiber: 0,
    healthScore: 97,
    tags: ['High-Protein', 'Low-Fat', 'Keto'],
  },
  {
    name: 'Extra-Firm Organic Tofu (Pressed)',
    brand: 'Nasoya',
    category: 'Lunch',
    servingSizeGrams: 170,
    protein: 21,
    carbs: 4,
    fat: 10,
    fiber: 2,
    healthScore: 91,
    tags: ['Vegan', 'High-Protein', 'Plant-Based'],
  },
  {
    name: 'Cooked Black Beans',
    brand: 'Whole Food',
    category: 'Lunch',
    servingSizeGrams: 172,
    protein: 15.2,
    carbs: 40.8,
    fat: 0.9,
    fiber: 15,
    healthScore: 94,
    tags: ['Vegan', 'High-Fiber', 'Plant-Based'],
  },
  {
    name: 'Baby Spinach & Arugula Mix',
    brand: 'Earthbound Farm',
    category: 'Lunch',
    servingSizeGrams: 90,
    protein: 2.6,
    carbs: 3.3,
    fat: 0.4,
    fiber: 2.1,
    healthScore: 100,
    tags: ['Vegan', 'Lean & Green', 'Keto'],
  },
  {
    name: 'Extra Virgin Olive Oil (1 Tbsp)',
    brand: 'California Olive Ranch',
    category: 'Lunch',
    servingSizeGrams: 14,
    protein: 0,
    carbs: 0,
    fat: 14,
    fiber: 0,
    healthScore: 88,
    tags: ['Vegan', 'Healthy Fats', 'Keto'],
  },
  {
    name: 'Grilled Chicken Caesar Salad Bowl (Light Dressing)',
    brand: 'AetherKitchen',
    category: 'Lunch',
    servingSizeGrams: 320,
    protein: 42,
    carbs: 14,
    fat: 12,
    fiber: 4.5,
    healthScore: 89,
    tags: ['High-Protein', 'Lean & Green', 'Low-Carb'],
  },

  // Dinner (11 items)
  {
    name: 'Wild Atlantic Salmon Fillet',
    brand: 'Whole Food',
    category: 'Dinner',
    servingSizeGrams: 170,
    protein: 37.4,
    carbs: 0,
    fat: 18.7,
    fiber: 0,
    healthScore: 95,
    tags: ['High-Protein', 'Omega-3', 'Keto'],
  },
  {
    name: 'Grass-Fed Sirloin Steak (90% Lean)',
    brand: 'ButcherBox',
    category: 'Dinner',
    servingSizeGrams: 170,
    protein: 44.2,
    carbs: 0,
    fat: 13.6,
    fiber: 0,
    healthScore: 88,
    tags: ['High-Protein', 'Iron-Rich', 'Keto'],
  },
  {
    name: 'Wild Cod Fillet (Herb Baked)',
    brand: 'Whole Food',
    category: 'Dinner',
    servingSizeGrams: 180,
    protein: 39.6,
    carbs: 0,
    fat: 1.5,
    fiber: 0,
    healthScore: 97,
    tags: ['High-Protein', 'Ultra-Lean', 'Keto'],
  },
  {
    name: 'Roasted Asparagus Spears',
    brand: 'Whole Food',
    category: 'Dinner',
    servingSizeGrams: 150,
    protein: 3.6,
    carbs: 6.2,
    fat: 0.3,
    fiber: 3.1,
    healthScore: 98,
    tags: ['Vegan', 'Lean & Green', 'Low-Calorie'],
  },
  {
    name: 'Cooked Brown Basmati Rice',
    brand: 'Lundberg',
    category: 'Dinner',
    servingSizeGrams: 190,
    protein: 5.1,
    carbs: 44.6,
    fat: 1.8,
    fiber: 3.5,
    healthScore: 88,
    tags: ['Vegan', 'Complex Carbs', 'Gluten-Free'],
  },
  {
    name: 'Tempeh (Marinated & Seared)',
    brand: 'Lightlife',
    category: 'Dinner',
    servingSizeGrams: 140,
    protein: 27,
    carbs: 11,
    fat: 14,
    fiber: 6,
    healthScore: 92,
    tags: ['Vegan', 'High-Protein', 'Probiotic'],
  },
  {
    name: 'Roasted Brussels Sprouts',
    brand: 'Whole Food',
    category: 'Dinner',
    servingSizeGrams: 150,
    protein: 4.5,
    carbs: 12,
    fat: 0.6,
    fiber: 5.7,
    healthScore: 96,
    tags: ['Vegan', 'Lean & Green', 'High-Fiber'],
  },
  {
    name: 'Grilled Shrimp Skewers',
    brand: 'Whole Food',
    category: 'Dinner',
    servingSizeGrams: 160,
    protein: 38.4,
    carbs: 0.4,
    fat: 1.9,
    fiber: 0,
    healthScore: 96,
    tags: ['High-Protein', 'Low-Fat', 'Keto'],
  },
  {
    name: 'Whole Wheat Penne Pasta (Cooked)',
    brand: 'Barilla Whole Grain',
    category: 'Dinner',
    servingSizeGrams: 170,
    protein: 8.5,
    carbs: 44,
    fat: 1.5,
    fiber: 6.5,
    healthScore: 85,
    tags: ['Vegan', 'Complex Carbs', 'High-Fiber'],
  },
  {
    name: 'Riced Cauliflower (Steamed)',
    brand: 'Green Giant',
    category: 'Dinner',
    servingSizeGrams: 170,
    protein: 3.4,
    carbs: 7.2,
    fat: 0.4,
    fiber: 3.8,
    healthScore: 98,
    tags: ['Vegan', 'Lean & Green', 'Keto', 'Low-Calorie'],
  },
  {
    name: 'Cooked Red Lentils',
    brand: 'Whole Food',
    category: 'Dinner',
    servingSizeGrams: 198,
    protein: 17.9,
    carbs: 39.9,
    fat: 0.8,
    fiber: 15.6,
    healthScore: 96,
    tags: ['Vegan', 'High-Fiber', 'Plant-Based'],
  },

  // Snacks (10 items) -> Total = 44 foods!
  {
    name: 'Raw California Almonds',
    brand: 'Blue Diamond',
    category: 'Snack',
    servingSizeGrams: 28,
    protein: 6,
    carbs: 6,
    fat: 14,
    fiber: 3.5,
    healthScore: 91,
    tags: ['Vegan', 'Healthy Fats', 'Keto'],
  },
  {
    name: 'Natural Creamy Peanut Butter (2 Tbsp)',
    brand: 'Teddie',
    category: 'Snack',
    servingSizeGrams: 32,
    protein: 8,
    carbs: 6,
    fat: 16,
    fiber: 2.5,
    healthScore: 86,
    tags: ['Vegan', 'Healthy Fats', 'Calorie-Dense'],
  },
  {
    name: 'Medium Banana',
    brand: 'Whole Food',
    category: 'Snack',
    servingSizeGrams: 118,
    protein: 1.3,
    carbs: 27,
    fat: 0.4,
    fiber: 3.1,
    healthScore: 93,
    tags: ['Vegan', 'Pre-Workout', 'Potassium'],
  },
  {
    name: 'Honeycrisp Apple',
    brand: 'Whole Food',
    category: 'Snack',
    servingSizeGrams: 182,
    protein: 0.5,
    carbs: 25.1,
    fat: 0.3,
    fiber: 4.4,
    healthScore: 95,
    tags: ['Vegan', 'High-Fiber', 'Micronutrient'],
  },
  {
    name: 'Steamed Shelled Edamame',
    brand: 'Seapoint Farms',
    category: 'Snack',
    servingSizeGrams: 140,
    protein: 16.8,
    carbs: 11.2,
    fat: 7,
    fiber: 7.4,
    healthScore: 95,
    tags: ['Vegan', 'High-Protein', 'High-Fiber'],
  },
  {
    name: 'Grass-Fed Beef Biltong / Jerky',
    brand: 'Stryve',
    category: 'Snack',
    servingSizeGrams: 42,
    protein: 24,
    carbs: 1,
    fat: 3,
    fiber: 0,
    healthScore: 88,
    tags: ['High-Protein', 'Keto', 'Low-Carb'],
  },
  {
    name: 'Micellar Casein Night Protein (Cocoa)',
    brand: 'Optimum Nutrition',
    category: 'Snack',
    servingSizeGrams: 34,
    protein: 24,
    carbs: 3,
    fat: 1,
    fiber: 1,
    healthScore: 90,
    tags: ['High-Protein', 'Slow-Digesting', 'Low-Fat'],
  },
  {
    name: 'Hass Avocado (Whole Medium)',
    brand: 'Whole Food',
    category: 'Snack',
    servingSizeGrams: 150,
    protein: 3,
    carbs: 12.8,
    fat: 22,
    fiber: 10,
    healthScore: 94,
    tags: ['Vegan', 'Healthy Fats', 'Keto', 'High-Fiber'],
  },
  {
    name: 'Plain Rice Cakes (2 Cakes)',
    brand: 'Lundberg',
    category: 'Snack',
    servingSizeGrams: 32,
    protein: 2.4,
    carbs: 26,
    fat: 0.8,
    fiber: 1.2,
    healthScore: 81,
    tags: ['Vegan', 'Pre-Workout', 'Low-Fat'],
  },
  {
    name: '85% Dark Chocolate Squares',
    brand: 'Lindt Excellence',
    category: 'Snack',
    servingSizeGrams: 30,
    protein: 3.3,
    carbs: 6.6,
    fat: 13.8,
    fiber: 3.6,
    healthScore: 84,
    tags: ['Vegan', 'Antioxidant', 'Keto'],
  },
];

async function runSeed(): Promise<void> {
  await connectDatabase();
  console.log('[SEED] Clearing existing AetherFuel collections...');

  await Promise.all([
    MealLog.deleteMany({}),
    NutritionRecord.deleteMany({}),
    DietPlan.deleteMany({}),
    Meal.deleteMany({}),
    Food.deleteMany({}),
    User.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('Aether123!', 10);

  // 1. Create Certified Trainer
  const trainerBio = {
    age: 32,
    gender: 'male' as const,
    heightCm: 182,
    weightKg: 84,
    activityLevel: 'active' as const,
    fitnessGoal: 'maintain' as const,
  };
  const trainer = await User.create({
    name: 'Marcus Vance, CSCS',
    email: 'trainer@aetherfuel.io',
    passwordHash,
    role: 'trainer',
    biometrics: trainerBio,
    dailyTargets: calculateMifflinStJeorTargets(trainerBio).dailyTargets,
  });

  // 2. Create Gym Members
  const member1Bio = {
    age: 27,
    gender: 'male' as const,
    heightCm: 179,
    weightKg: 82,
    activityLevel: 'active' as const,
    fitnessGoal: 'cut' as const,
  };
  const member1 = await User.create({
    name: 'Alex Mercer',
    email: 'alex@aetherfuel.io',
    passwordHash,
    role: 'member',
    assignedTrainerId: trainer._id,
    biometrics: member1Bio,
    dailyTargets: calculateMifflinStJeorTargets(member1Bio).dailyTargets,
  });

  const member2Bio = {
    age: 25,
    gender: 'female' as const,
    heightCm: 168,
    weightKg: 61,
    activityLevel: 'moderate' as const,
    fitnessGoal: 'bulk' as const,
  };
  const member2 = await User.create({
    name: 'Elena Rostova',
    email: 'elena@aetherfuel.io',
    passwordHash,
    role: 'member',
    assignedTrainerId: trainer._id,
    biometrics: member2Bio,
    dailyTargets: calculateMifflinStJeorTargets(member2Bio).dailyTargets,
  });

  const member3Bio = {
    age: 31,
    gender: 'female' as const,
    heightCm: 167,
    weightKg: 64,
    activityLevel: 'moderate' as const,
    fitnessGoal: 'maintain' as const,
  };
  const member3 = await User.create({
    name: 'Samira Patel',
    email: 'samira@aetherfuel.io',
    passwordHash,
    role: 'member',
    assignedTrainerId: trainer._id,
    biometrics: member3Bio,
    dailyTargets: calculateMifflinStJeorTargets(member3Bio).dailyTargets,
  });

  // 3. Seed 44 Foods
  const foodDocs = SEED_FOODS.map((f) => buildFoodDoc(f, trainer._id));
  const insertedFoods = await Food.insertMany(foodDocs);
  const byName = new Map(insertedFoods.map((f) => [f.name, f]));

  console.log(`[SEED] Inserted ${insertedFoods.length} Atwater-validated foods.`);

  // 4. Create Composite Meals
  const mealDefs = [
    {
      name: 'Anabolic Protein Oats Bowl',
      mealType: 'Breakfast' as MealCategory,
      items: [
        { name: 'Rolled Steel-Cut Oats (Dry)', grams: 80 },
        { name: 'Whey Protein Isolate (Vanilla)', grams: 32 },
        { name: 'Blueberries (Fresh Organic)', grams: 140 },
      ],
    },
    {
      name: 'Shredder Chicken & Quinoa Power Plate',
      mealType: 'Lunch' as MealCategory,
      items: [
        { name: 'Grilled Skinless Chicken Breast', grams: 170 },
        { name: 'Cooked Tri-Color Quinoa', grams: 185 },
        { name: 'Steamed Broccoli Florets', grams: 150 },
        { name: 'Extra Virgin Olive Oil (1 Tbsp)', grams: 14 },
      ],
    },
    {
      name: 'Omega Recovery Salmon & Asparagus',
      mealType: 'Dinner' as MealCategory,
      items: [
        { name: 'Wild Atlantic Salmon Fillet', grams: 170 },
        { name: 'Cooked Brown Basmati Rice', grams: 190 },
        { name: 'Roasted Asparagus Spears', grams: 150 },
      ],
    },
    {
      name: 'Pre-Lift Energy Stack',
      mealType: 'Snack' as MealCategory,
      items: [
        { name: 'Medium Banana', grams: 118 },
        { name: 'Plain Rice Cakes (2 Cakes)', grams: 32 },
        { name: 'Natural Creamy Peanut Butter (2 Tbsp)', grams: 16 },
      ],
    },
  ];

  const insertedMeals = [];
  for (const def of mealDefs) {
    let p = 0;
    let c = 0;
    let f = 0;
    const mealItems = [];
    for (const item of def.items) {
      const food = byName.get(item.name)!;
      const mult = item.grams / food.servingSizeGrams;
      p += food.nutritionPerServing.protein * mult;
      c += food.nutritionPerServing.carbs * mult;
      f += food.nutritionPerServing.fat * mult;
      mealItems.push({ foodId: food._id, grams: item.grams });
    }
    const rP = round1(p);
    const rC = round1(c);
    const rF = round1(f);
    const createdMeal = await Meal.create({
      name: def.name,
      mealType: def.mealType,
      items: mealItems,
      totalNutrition: {
        calories: calculateAtwaterCalories(rP, rC, rF),
        protein: rP,
        carbs: rC,
        fat: rF,
      },
      isTemplate: true,
      createdBy: trainer._id,
    });
    insertedMeals.push(createdMeal);
  }

  console.log(`[SEED] Inserted ${insertedMeals.length} composite meal templates.`);

  // 5. Create Active DietPlans for Alex & Elena
  const pickFood = (name: string) => byName.get(name)!._id;

  await DietPlan.create({
    title: 'Phase 2 Lean Recomp & Metabolic Cut',
    memberId: member1._id,
    trainerId: trainer._id,
    goalType: 'cut',
    targetCalories: member1.dailyTargets.calories,
    macroSplit: { proteinPct: 35, carbsPct: 40, fatPct: 25 },
    scheduledMeals: [
      {
        mealType: 'Breakfast',
        recommendedFoods: [
          { foodId: pickFood('Egg Whites (Pasteurized Liquid)'), quantity: 1.5 },
          { foodId: pickFood('Rolled Steel-Cut Oats (Dry)'), quantity: 1 },
          { foodId: pickFood('Blueberries (Fresh Organic)'), quantity: 1 },
        ],
      },
      {
        mealType: 'Lunch',
        recommendedFoods: [
          { foodId: pickFood('Grilled Skinless Chicken Breast'), quantity: 1 },
          { foodId: pickFood('Cooked Tri-Color Quinoa'), quantity: 1 },
          { foodId: pickFood('Steamed Broccoli Florets'), quantity: 1.2 },
        ],
      },
      {
        mealType: 'Dinner',
        recommendedFoods: [
          { foodId: pickFood('Wild Atlantic Salmon Fillet'), quantity: 1 },
          { foodId: pickFood('Roasted Asparagus Spears'), quantity: 1.2 },
          { foodId: pickFood('Riced Cauliflower (Steamed)'), quantity: 1 },
        ],
      },
      {
        mealType: 'Snack',
        recommendedFoods: [
          { foodId: pickFood('0% Nonfat Greek Yogurt'), quantity: 1 },
          { foodId: pickFood('Raw California Almonds'), quantity: 1 },
        ],
      },
    ],
    status: 'active',
    notes:
      'Prioritize 2.2g/kg protein on lifting days. Hit 3.5L hydration before 8 PM.',
    feedbackMessages: [],
  });

  await DietPlan.create({
    title: 'Hypertrophy Clean Surplus Protocol',
    memberId: member2._id,
    trainerId: trainer._id,
    goalType: 'bulk',
    targetCalories: member2.dailyTargets.calories,
    macroSplit: { proteinPct: 28, carbsPct: 50, fatPct: 22 },
    scheduledMeals: [
      {
        mealType: 'Breakfast',
        recommendedFoods: [
          { foodId: pickFood('Whole Pasture-Raised Eggs (3 Large)'), quantity: 1 },
          { foodId: pickFood('Rolled Steel-Cut Oats (Dry)'), quantity: 1.2 },
          { foodId: pickFood('Medium Banana'), quantity: 1 },
        ],
      },
      {
        mealType: 'Lunch',
        recommendedFoods: [
          { foodId: pickFood('93% Lean Ground Turkey'), quantity: 1 },
          { foodId: pickFood('Cooked Jasmine White Rice'), quantity: 1.2 },
          { foodId: pickFood('Baby Spinach & Arugula Mix'), quantity: 1 },
        ],
      },
      {
        mealType: 'Dinner',
        recommendedFoods: [
          { foodId: pickFood('Grass-Fed Sirloin Steak (90% Lean)'), quantity: 1 },
          { foodId: pickFood('Baked Sweet Potato'), quantity: 1.2 },
          { foodId: pickFood('Roasted Brussels Sprouts'), quantity: 1 },
        ],
      },
      {
        mealType: 'Snack',
        recommendedFoods: [
          { foodId: pickFood('Whey Protein Isolate (Vanilla)'), quantity: 1 },
          { foodId: pickFood('Natural Creamy Peanut Butter (2 Tbsp)'), quantity: 1 },
        ],
      },
    ],
    status: 'active',
    notes:
      'Focus on progressive overload on lower-body days with full carb replenishment.',
    feedbackMessages: [],
  });

  await DietPlan.create({
    title: 'Metabolic Recomp Maintenance Protocol',
    memberId: member3._id,
    trainerId: trainer._id,
    goalType: 'maintain',
    targetCalories: member3.dailyTargets.calories,
    macroSplit: { proteinPct: 30, carbsPct: 45, fatPct: 25 },
    scheduledMeals: [
      {
        mealType: 'Breakfast',
        recommendedFoods: [
          { foodId: pickFood('0% Nonfat Greek Yogurt'), quantity: 1 },
          { foodId: pickFood('Blueberries (Fresh Organic)'), quantity: 1 },
        ],
      },
      {
        mealType: 'Lunch',
        recommendedFoods: [
          { foodId: pickFood('Yellowfin Tuna Steak (Seared)'), quantity: 1 },
          { foodId: pickFood('Cooked Tri-Color Quinoa'), quantity: 1 },
        ],
      },
      {
        mealType: 'Dinner',
        recommendedFoods: [
          { foodId: pickFood('Wild Cod Fillet (Herb Baked)'), quantity: 1 },
          { foodId: pickFood('Baked Sweet Potato'), quantity: 1 },
        ],
      },
    ],
    status: 'active',
    notes: 'Balanced micronutrient density with steady energy across training days.',
    feedbackMessages: [],
  });

  // 6. Seed 30 Days of Historical MealLogs + Today's Partial Logs
  const logPlan = [
    { foodName: 'Egg Whites (Pasteurized Liquid)', mealType: 'Breakfast' as MealCategory, mult: 1.5 },
    { foodName: 'Rolled Steel-Cut Oats (Dry)', mealType: 'Breakfast' as MealCategory, mult: 1 },
    { foodName: 'Grilled Skinless Chicken Breast', mealType: 'Lunch' as MealCategory, mult: 1 },
    { foodName: 'Cooked Tri-Color Quinoa', mealType: 'Lunch' as MealCategory, mult: 1 },
    { foodName: 'Steamed Broccoli Florets', mealType: 'Lunch' as MealCategory, mult: 1 },
    { foodName: 'Wild Atlantic Salmon Fillet', mealType: 'Dinner' as MealCategory, mult: 1 },
    { foodName: 'Cooked Brown Basmati Rice', mealType: 'Dinner' as MealCategory, mult: 0.8 },
    { foodName: '0% Nonfat Greek Yogurt', mealType: 'Snack' as MealCategory, mult: 1 },
    { foodName: 'Raw California Almonds', mealType: 'Snack' as MealCategory, mult: 1 },
  ];

  const today = new Date();
  for (let offset = 29; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const dateStr = formatDateYYYYMMDD(d);

    // For today (offset === 0), log Breakfast + Lunch so user can actively log Dinner/Snack live!
    const slice = offset === 0 ? logPlan.slice(0, 5) : logPlan;
    const dayVariance = offset === 0 ? 1 : 0.88 + ((offset * 7) % 24) / 100;

    const logs = slice.map((entry, idx) => {
      const food = byName.get(entry.foodName)!;
      const mult = Math.round(entry.mult * dayVariance * 100) / 100;
      const p = round1(food.nutritionPerServing.protein * mult);
      const c = round1(food.nutritionPerServing.carbs * mult);
      const f = round1(food.nutritionPerServing.fat * mult);
      const loggedAt = new Date(d);
      loggedAt.setHours(8 + idx, 15, 0, 0);
      if (loggedAt > new Date()) {
        loggedAt.setTime(Date.now() - 60000 * (5 - idx));
      }
      return {
        userId: member1._id,
        date: dateStr,
        mealType: entry.mealType,
        foodId: food._id,
        mealId: null,
        quantityMultiplier: mult,
        loggedNutrition: {
          calories: calculateAtwaterCalories(p, c, f),
          protein: p,
          carbs: c,
          fat: f,
        },
        loggedAt,
      };
    });

    await MealLog.insertMany(logs);
    await NutritionRecord.findOneAndUpdate(
      { userId: member1._id, date: dateStr },
      { $set: { waterIntakeMl: offset === 0 ? 1750 : 2500 + (offset % 3) * 250 } },
      { upsert: true },
    );
    await recalculateDailyNutritionRecord(member1._id.toString(), dateStr);

    // Also seed logs for member2 and member3 (last 14 days for fast seeding)
    if (offset < 14) {
      for (const mUser of [member2, member3]) {
        const mSlice = offset === 0 ? logPlan.slice(0, 4) : logPlan;
        const mLogs = mSlice.map((entry, idx) => {
          const food = byName.get(entry.foodName)!;
          const mult = Math.round(entry.mult * (mUser === member2 ? 0.95 : 0.9) * 100) / 100;
          const p = round1(food.nutritionPerServing.protein * mult);
          const c = round1(food.nutritionPerServing.carbs * mult);
          const f = round1(food.nutritionPerServing.fat * mult);
          const loggedAt = new Date(d);
          loggedAt.setHours(9 + idx, 0, 0, 0);
          if (loggedAt > new Date()) {
            loggedAt.setTime(Date.now() - 60000 * (4 - idx));
          }
          return {
            userId: mUser._id,
            date: dateStr,
            mealType: entry.mealType,
            foodId: food._id,
            mealId: null,
            quantityMultiplier: mult,
            loggedNutrition: {
              calories: calculateAtwaterCalories(p, c, f),
              protein: p,
              carbs: c,
              fat: f,
            },
            loggedAt,
          };
        });
        await MealLog.insertMany(mLogs);
        await recalculateDailyNutritionRecord(mUser._id.toString(), dateStr);
      }
    }
  }

  console.log('[SEED] Seed complete!');
  console.log('Demo Accounts (password: Aether123!):');
  console.log('  Trainer -> trainer@aetherfuel.io');
  console.log('  Member  -> alex@aetherfuel.io (Cut goal)');
  console.log('  Member  -> elena@aetherfuel.io (Bulk goal)');
  console.log('  Member  -> samira@aetherfuel.io (Maintain goal)');

  await disconnectDatabase();
}

runSeed().catch(async (err) => {
  console.error('[SEED] Failed:', err);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
