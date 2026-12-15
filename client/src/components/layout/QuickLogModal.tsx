import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Layers, Plus, Search, Sparkles, X } from 'lucide-react';
import { useDebounce } from '../../hooks/useDebounce';
import { useCreateMealLog, useFoods, useMeals } from '../../hooks/useNutrition';
import { calculateAtwaterCalories } from '../../lib/nutrition';
import { useAppStore } from '../../store/useAppStore';
import type { CompositeMeal, FoodItem, MealCategory } from '../../types';

const MEAL_SLOTS: MealCategory[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

export function QuickLogModal() {
  const open = useAppStore((s) => s.quickLogOpen);
  const closeQuickLog = useAppStore((s) => s.closeQuickLog);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const defaultMealType = useAppStore((s) => s.quickLogMealType);

  const [tab, setTab] = useState<'foods' | 'meals'>('foods');
  const [mealType, setMealType] = useState<MealCategory>(defaultMealType);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState<string>('150');
  const [selectedMeal, setSelectedMeal] = useState<CompositeMeal | null>(null);
  const [multiplier, setMultiplier] = useState<string>('1');

  useEffect(() => {
    setMealType(defaultMealType);
  }, [defaultMealType, open]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) closeQuickLog();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, closeQuickLog]);

  const { data: foodsData, isLoading: loadingFoods } = useFoods({
    search: debouncedSearch || undefined,
  });
  const { data: mealsData } = useMeals();
  const createLog = useCreateMealLog(selectedDate);

  const handleSelectFood = (food: FoodItem) => {
    setSelectedFood(food);
    setSelectedMeal(null);
    setGrams(String(food.servingSizeGrams));
  };

  const handleSelectMeal = (meal: CompositeMeal) => {
    setSelectedMeal(meal);
    setSelectedFood(null);
    setMultiplier('1');
  };

  const handleSubmit = async () => {
    if (selectedFood) {
      const g = Number(grams);
      if (!Number.isFinite(g) || g <= 0) return;
      createLog.mutate({
        date: selectedDate,
        mealType,
        foodId: selectedFood._id,
        grams: g,
        optimisticFood: selectedFood,
      });
      closeQuickLog();
    } else if (selectedMeal) {
      const m = Number(multiplier);
      if (!Number.isFinite(m) || m <= 0) return;
      createLog.mutate({
        date: selectedDate,
        mealType,
        mealId: selectedMeal._id,
        quantityMultiplier: m,
        optimisticMeal: selectedMeal,
      });
      closeQuickLog();
    }
  };

  const previewMacros = (() => {
    if (selectedFood) {
      const g = Math.max(0, Number(grams) || 0);
      const ratio = g / selectedFood.servingSizeGrams;
      const p = Math.round(selectedFood.nutritionPerServing.protein * ratio * 10) / 10;
      const c = Math.round(selectedFood.nutritionPerServing.carbs * ratio * 10) / 10;
      const f = Math.round(selectedFood.nutritionPerServing.fat * ratio * 10) / 10;
      return { calories: calculateAtwaterCalories(p, c, f), p, c, f };
    }
    if (selectedMeal) {
      const m = Math.max(0, Number(multiplier) || 0);
      const p = Math.round(selectedMeal.totalNutrition.protein * m * 10) / 10;
      const c = Math.round(selectedMeal.totalNutrition.carbs * m * 10) / 10;
      const f = Math.round(selectedMeal.totalNutrition.fat * m * 10) / 10;
      return { calories: calculateAtwaterCalories(p, c, f), p, c, f };
    }
    return null;
  })();

  const foods = foodsData?.items ?? [];
  const filteredMeals = (mealsData ?? []).filter((m) =>
    debouncedSearch
      ? m.name.toLowerCase().includes(debouncedSearch.toLowerCase())
      : true,
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm flex items-start justify-center p-4 pt-12 md:pt-20"
          onClick={closeQuickLog}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -12 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-elevated w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
          >
            {/* Header & Search */}
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-lime-600" />
                  <h3 className="text-sm font-bold text-slate-900 tracking-wide">
                    Quick-Log Telemetry
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">
                    ({selectedDate})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeQuickLog}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {MEAL_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setMealType(slot)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      mealType === slot
                        ? 'bg-[#A3E635] text-slate-950 shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
                <div className="ml-auto flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setTab('foods')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                      tab === 'foods'
                        ? 'bg-white text-cyan-700 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Foods
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('meals')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                      tab === 'meals'
                        ? 'bg-white text-purple-700 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Composite Meals
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    tab === 'foods'
                      ? 'Search 40+ gym foods (e.g. Chicken, Salmon, Whey, Oats)...'
                      : 'Search composite meal templates...'
                  }
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            {/* List */}
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
              {tab === 'foods' ? (
                loadingFoods ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Scanning food database...
                  </div>
                ) : foods.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No matching foods found.
                  </div>
                ) : (
                  foods.map((food) => {
                    const active = selectedFood?._id === food._id;
                    return (
                      <button
                        key={food._id}
                        type="button"
                        onClick={() => handleSelectFood(food)}
                        className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition ${
                          active ? 'bg-lime-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {food.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {food.brand} · {food.servingSizeGrams}g serving ·{' '}
                            <span className="text-lime-700 font-semibold">
                              Score {food.healthScore}
                            </span>
                          </p>
                        </div>
                        <div className="text-right shrink-0 font-mono text-xs">
                          <p className="text-slate-900 font-bold">
                            {food.nutritionPerServing.calories} kcal
                          </p>
                          <p className="text-[11px] text-slate-500">
                            <span className="text-cyan-700">
                              P:{food.nutritionPerServing.protein}g
                            </span>{' '}
                            <span className="text-purple-700">
                              C:{food.nutritionPerServing.carbs}g
                            </span>{' '}
                            <span className="text-amber-600">
                              F:{food.nutritionPerServing.fat}g
                            </span>
                          </p>
                        </div>
                      </button>
                    );
                  })
                )
              ) : filteredMeals.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No composite meals found.
                </div>
              ) : (
                filteredMeals.map((meal) => {
                  const active = selectedMeal?._id === meal._id;
                  return (
                    <button
                      key={meal._id}
                      type="button"
                      onClick={() => handleSelectMeal(meal)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition ${
                        active ? 'bg-purple-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <Layers className="w-4 h-4 text-purple-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {meal.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {meal.mealType} · {meal.items.length} ingredients
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono text-xs">
                        <p className="text-slate-900 font-bold">
                          {meal.totalNutrition.calories} kcal
                        </p>
                        <p className="text-[11px] text-slate-500">
                          P:{meal.totalNutrition.protein}g C:{meal.totalNutrition.carbs}g F:{meal.totalNutrition.fat}g
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Selected Action Bar */}
            {(selectedFood || selectedMeal) && previewMacros && (
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {selectedFood ? (
                    <label className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                      <span>Grams:</span>
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        step={5}
                        value={grams}
                        onChange={(e) => setGrams(e.target.value)}
                        className="w-24 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-mono text-slate-900 text-sm focus:outline-none focus:border-lime-600"
                      />
                    </label>
                  ) : (
                    <label className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                      <span>Servings:</span>
                      <input
                        type="number"
                        min={0.1}
                        max={20}
                        step={0.25}
                        value={multiplier}
                        onChange={(e) => setMultiplier(e.target.value)}
                        className="w-24 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-mono text-slate-900 text-sm focus:outline-none focus:border-purple-600"
                      />
                    </label>
                  )}
                  <div className="text-xs font-mono text-slate-600">
                    <span className="text-slate-900 font-bold">
                      {previewMacros.calories} kcal
                    </span>{' '}
                    ·{' '}
                    <span className="text-cyan-700">P {previewMacros.p}g</span>{' '}
                    ·{' '}
                    <span className="text-purple-700">C {previewMacros.c}g</span>{' '}
                    ·{' '}
                    <span className="text-amber-600">F {previewMacros.f}g</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={previewMacros.calories <= 0}
                  onClick={handleSubmit}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#A3E635] text-slate-950 font-bold text-sm hover:brightness-95 disabled:opacity-40 transition shadow-neon-lime"
                >
                  <Plus className="w-4 h-4" />
                  Log to {mealType}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
