import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Layers, Plus, Search, Trash2, Utensils, X } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDebounce } from '../hooks/useDebounce';
import {
  useCreateFood,
  useCreateMealLog,
  useFoods,
  useMeals,
} from '../hooks/useNutrition';
import { api, getApiErrorMessage } from '../lib/api';
import { calculateAtwaterCalories } from '../lib/nutrition';
import { useAppStore } from '../store/useAppStore';
import type { FoodItem, MealCategory } from '../types';
import { GlassCard } from '../components/ui/GlassCard';
import { Skeleton } from '../components/ui/Skeleton';

const CATEGORIES = ['All', 'Breakfast', 'Lunch', 'Dinner', 'Snack'] as const;
const DENSITIES = [
  { value: 'all', label: 'All Macros' },
  { value: 'high-protein', label: 'High-Protein (≥30%)' },
  { value: 'low-carb', label: 'Low-Carb (≤15g)' },
  { value: 'high-fiber', label: 'High-Fiber (≥5g)' },
  { value: 'low-fat', label: 'Low-Fat (≤5g)' },
];

export function FoodsPage() {
  const selectedDate = useAppStore((s) => s.selectedDate);
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [category, setCategory] = useState<string>('All');
  const [macroDensity, setMacroDensity] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'foods' | 'meals'>('foods');

  // Create Food Modal state
  const [showFoodModal, setShowFoodModal] = useState(false);
  const [foodName, setFoodName] = useState('');
  const [foodBrand, setFoodBrand] = useState('Whole Food');
  const [foodCat, setFoodCat] = useState<MealCategory>('Lunch');
  const [servingGrams, setServingGrams] = useState(100);
  const [protein, setProtein] = useState(25);
  const [carbs, setCarbs] = useState(10);
  const [fat, setFat] = useState(4);
  const [fiber, setFiber] = useState(2);
  const [healthScore, setHealthScore] = useState(88);
  const [tagsText, setTagsText] = useState('High-Protein, Clean');

  // Create Composite Meal Modal state
  const [showMealModal, setShowMealModal] = useState(false);
  const [mealName, setMealName] = useState('');
  const [mealCategory, setMealCategory] = useState<MealCategory>('Lunch');
  const [mealItems, setMealItems] = useState<
    Array<{ foodId: string; grams: number }>
  >([]);

  const computedCalories = calculateAtwaterCalories(protein, carbs, fat);

  const { data: foodsData, isLoading } = useFoods({
    search: debouncedSearch || undefined,
    category,
    macroDensity,
  });
  const { data: mealsData } = useMeals();
  const createFood = useCreateFood();
  const createLog = useCreateMealLog(selectedDate);

  const createCompositeMeal = useMutation({
    mutationFn: async () => {
      const validItems = mealItems.filter((i) => i.foodId && i.grams > 0);
      const { data } = await api.post('/meals', {
        name: mealName,
        mealType: mealCategory,
        items: validItems,
        isTemplate: true,
      });
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['meals'] });
      setShowMealModal(false);
      setMealName('');
      addToast({
        title: 'Composite Meal Saved',
        description: 'Added to reusable Meal Matrix templates.',
        variant: 'violet',
      });
    },
    onError: (err) => {
      addToast({
        title: 'Failed to create meal',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
  });

  const deleteFood = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/foods/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['foods'] });
      addToast({ title: 'Food Removed', variant: 'amber' });
    },
    onError: (err) => {
      addToast({
        title: 'Cannot delete food',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
  });

  const handleCreateFood = async (e: FormEvent) => {
    e.preventDefault();
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    await createFood.mutateAsync({
      name: foodName,
      brand: foodBrand,
      category: foodCat,
      servingSizeGrams: servingGrams,
      nutritionPerServing: {
        calories: computedCalories,
        protein,
        carbs,
        fat,
        fiber,
      },
      healthScore,
      tags,
    });
    setShowFoodModal(false);
    setFoodName('');
  };

  const quickLogFood = (food: FoodItem) => {
    createLog.mutate({
      date: selectedDate,
      mealType: food.category,
      foodId: food._id,
      grams: food.servingSizeGrams,
      optimisticFood: food,
    });
  };

  const foods = foodsData?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-lime-700 font-semibold">
            Atwater-Verified Registry
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5 flex items-center gap-2">
            <Utensils className="w-6 h-6 text-cyan-600" />
            Food & Meal Matrix
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab('foods')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'foods'
                  ? 'bg-white text-cyan-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Foods ({foodsData?.total ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('meals')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'meals'
                  ? 'bg-white text-purple-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Composite Meals ({mealsData?.length ?? 0})
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (foods.length > 0 && mealItems.length === 0) {
                setMealItems([
                  { foodId: foods[0]._id, grams: foods[0].servingSizeGrams },
                ]);
              }
              setShowMealModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 text-white font-bold text-xs hover:bg-purple-700 transition shadow-sm"
          >
            <Layers className="w-4 h-4" />
            Composite Meal
          </button>

          <button
            type="button"
            onClick={() => setShowFoodModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#A3E635] text-slate-950 font-bold text-xs hover:brightness-95 transition shadow-neon-lime"
          >
            <Plus className="w-4 h-4" />
            Custom Food
          </button>
        </div>
      </div>

      {activeTab === 'foods' ? (
        <>
          {/* Filter Bar */}
          <GlassCard className="p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by food name, brand, or dietary tag..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <select
                value={macroDensity}
                onChange={(e) => setMacroDensity(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-lime-600"
              >
                {DENSITIES.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                    category === c
                      ? 'bg-lime-100 text-lime-800 border border-lime-300'
                      : 'bg-slate-100 text-slate-600 border border-slate-200 hover:text-slate-900'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </GlassCard>

          {/* Foods Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-44" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {foods.map((food) => {
                const canDelete =
                  user &&
                  (food.createdBy === user._id || user.role !== 'member');
                return (
                  <motion.div
                    key={food._id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-700 border border-cyan-200 font-semibold">
                          {food.category}
                        </span>
                        <span className="text-xs font-mono font-bold text-lime-700">
                          Score {food.healthScore}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-2">
                        {food.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {food.brand} · {food.servingSizeGrams}g serving
                      </p>

                      <div className="flex flex-wrap gap-1 mt-2.5">
                        {food.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-3 border-t border-slate-100">
                      <div className="grid grid-cols-4 gap-2 text-center font-mono text-xs">
                        <div className="rounded-lg bg-slate-50 border border-slate-200/70 py-1.5">
                          <p className="text-[10px] text-slate-500">KCAL</p>
                          <p className="font-bold text-slate-900">
                            {food.nutritionPerServing.calories}
                          </p>
                        </div>
                        <div className="rounded-lg bg-cyan-50/70 border border-cyan-200/60 py-1.5">
                          <p className="text-[10px] text-cyan-700">PRO</p>
                          <p className="font-bold text-slate-900">
                            {food.nutritionPerServing.protein}g
                          </p>
                        </div>
                        <div className="rounded-lg bg-purple-50/70 border border-purple-200/60 py-1.5">
                          <p className="text-[10px] text-purple-700">CARB</p>
                          <p className="font-bold text-slate-900">
                            {food.nutritionPerServing.carbs}g
                          </p>
                        </div>
                        <div className="rounded-lg bg-amber-50/70 border border-amber-200/60 py-1.5">
                          <p className="text-[10px] text-amber-700">FAT</p>
                          <p className="font-bold text-slate-900">
                            {food.nutritionPerServing.fat}g
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => quickLogFood(food)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-lime-100 hover:bg-[#A3E635] text-lime-800 hover:text-slate-950 font-bold text-xs transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Log 1 Serving ({food.servingSizeGrams}g)
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => deleteFood.mutate(food._id)}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 transition"
                            title="Delete food"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(mealsData ?? []).map((meal) => (
            <GlassCard key={meal._id} className="p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 border border-purple-200 flex items-center justify-center text-purple-700">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {meal.name}
                    </h3>
                    <p className="text-xs font-mono text-slate-500">
                      {meal.mealType} · {meal.items.length} foods
                    </p>
                  </div>
                </div>
                <span className="text-sm font-mono font-bold text-lime-700">
                  {meal.totalNutrition.calories} kcal
                </span>
              </div>

              <div className="text-xs font-mono flex gap-4 font-semibold">
                <span className="text-cyan-700">
                  Protein: {meal.totalNutrition.protein}g
                </span>
                <span className="text-purple-700">
                  Carbs: {meal.totalNutrition.carbs}g
                </span>
                <span className="text-amber-600">
                  Fat: {meal.totalNutrition.fat}g
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  createLog.mutate({
                    date: selectedDate,
                    mealType: meal.mealType,
                    mealId: meal._id,
                    quantityMultiplier: 1,
                    optimisticMeal: meal,
                  })
                }
                className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs transition shadow-sm"
              >
                + Log Composite Meal to {meal.mealType}
              </button>
            </GlassCard>
          ))}
        </div>
      )}

      {/* Custom Food Modal */}
      {showFoodModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowFoodModal(false)}
        >
          <GlassCard
            elevated
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Create Custom Atwater Food
              </h2>
              <button
                type="button"
                onClick={() => setShowFoodModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateFood} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Food Name
                  </label>
                  <input
                    type="text"
                    required
                    value={foodName}
                    onChange={(e) => setFoodName(e.target.value)}
                    placeholder="Bison Tenderloin"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Brand
                  </label>
                  <input
                    type="text"
                    value={foodBrand}
                    onChange={(e) => setFoodBrand(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Category
                  </label>
                  <select
                    value={foodCat}
                    onChange={(e) => setFoodCat(e.target.value as MealCategory)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                  >
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Dinner">Dinner</option>
                    <option value="Snack">Snack</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Serving (g)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={servingGrams}
                    onChange={(e) => setServingGrams(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Health Score
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={healthScore}
                    onChange={(e) => setHealthScore(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] text-cyan-700 font-semibold mb-1">
                    Protein (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={protein}
                    onChange={(e) => setProtein(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-purple-700 font-semibold mb-1">
                    Carbs (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={carbs}
                    onChange={(e) => setCarbs(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-600 font-semibold mb-1">
                    Fat (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={fat}
                    onChange={(e) => setFat(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Fiber (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={fiber}
                    onChange={(e) => setFiber(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                />
              </div>

              <div className="p-3 rounded-xl bg-lime-50 border border-lime-200 flex items-center justify-between text-xs font-mono">
                <span className="text-slate-600">
                  Atwater Computed Energy:
                </span>
                <span className="text-lime-700 font-bold">
                  {computedCalories} kcal
                </span>
              </div>

              <button
                type="submit"
                disabled={createFood.isPending}
                className="w-full py-2.5 rounded-xl bg-[#A3E635] text-slate-950 font-bold text-sm hover:brightness-95 transition shadow-neon-lime"
              >
                {createFood.isPending ? 'Saving...' : 'Save to Food Matrix'}
              </button>
            </form>
          </GlassCard>
        </div>
      )}

      {/* Composite Meal Modal */}
      {showMealModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowMealModal(false)}
        >
          <GlassCard
            elevated
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Create Composite Meal Template
              </h2>
              <button
                type="button"
                onClick={() => setShowMealModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-600 mb-1">
                  Meal Name
                </label>
                <input
                  type="text"
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  placeholder="Post-Lift Steak & Sweet Potato"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Slot
                </label>
                <select
                  value={mealCategory}
                  onChange={(e) =>
                    setMealCategory(e.target.value as MealCategory)
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                >
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Dinner">Dinner</option>
                  <option value="Snack">Snack</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Ingredients (Grams)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setMealItems((prev) => [
                      ...prev,
                      {
                        foodId: foods[0]?._id ?? '',
                        grams: foods[0]?.servingSizeGrams ?? 100,
                      },
                    ])
                  }
                  className="text-xs text-purple-700 font-semibold"
                >
                  + Add Ingredient
                </button>
              </div>
              {mealItems.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={item.foodId}
                    onChange={(e) =>
                      setMealItems((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, foodId: e.target.value } : r,
                        ),
                      )
                    }
                    className="col-span-8 px-2 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
                  >
                    {foods.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.name} ({f.servingSizeGrams}g ={' '}
                        {f.nutritionPerServing.calories} kcal)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={item.grams}
                    onChange={(e) =>
                      setMealItems((prev) =>
                        prev.map((r, i) =>
                          i === idx
                            ? { ...r, grams: Number(e.target.value) }
                            : r,
                        ),
                      )
                    }
                    className="col-span-3 px-2 py-2 rounded-xl bg-white border border-slate-300 text-xs font-mono text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMealItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 text-slate-400 hover:text-rose-600 flex justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {(() => {
              const map = new Map(foods.map((f) => [f._id, f]));
              let p = 0;
              let c = 0;
              let f = 0;
              for (const item of mealItems) {
                const food = map.get(item.foodId);
                if (!food || item.grams <= 0) continue;
                const mult = item.grams / food.servingSizeGrams;
                p += food.nutritionPerServing.protein * mult;
                c += food.nutritionPerServing.carbs * mult;
                f += food.nutritionPerServing.fat * mult;
              }
              const cal = calculateAtwaterCalories(p, c, f);
              return (
                <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-700">
                    P:{Math.round(p)}g · C:{Math.round(c)}g · F:{Math.round(f)}g
                  </span>
                  <span className="text-purple-700 font-bold">{cal} kcal</span>
                </div>
              );
            })()}

            <button
              type="button"
              disabled={
                !mealName.trim() ||
                mealItems.length === 0 ||
                createCompositeMeal.isPending
              }
              onClick={() => createCompositeMeal.mutate()}
              className="w-full py-2.5 rounded-xl bg-purple-600 text-white font-bold text-sm hover:bg-purple-700 disabled:opacity-40 transition"
            >
              {createCompositeMeal.isPending
                ? 'Saving...'
                : 'Save Composite Meal'}
            </button>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
