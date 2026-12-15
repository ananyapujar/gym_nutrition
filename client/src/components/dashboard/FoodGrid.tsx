import { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Sparkles } from 'lucide-react';
import { useCreateMealLog, useFoods } from '../../hooks/useNutrition';
import type { FitnessGoal, FoodItem, MealCategory } from '../../types';
import { GlassCard } from '../ui/GlassCard';
import { Skeleton } from '../ui/Skeleton';
import { MealCategoryHeader } from '../theme/GymNutritionArtwork';

const TAG_FILTERS = ['All', 'High-Protein', 'Lean & Green', 'Vegan', 'Keto'];

interface FoodGridProps {
  date: string;
  fitnessGoal?: FitnessGoal;
  remainingCalories?: number;
  remainingProtein?: number;
}

export function FoodGrid({
  date,
  fitnessGoal = 'maintain',
  remainingCalories = 2000,
  remainingProtein = 100,
}: FoodGridProps) {
  const [selectedTag, setSelectedTag] = useState('All');
  const { data, isLoading } = useFoods({
    tag: selectedTag === 'All' ? undefined : selectedTag,
  });
  const createLog = useCreateMealLog(date);

  // Score & rank real DB foods dynamically against the athlete's goal and remaining budget
  const foods = [...(data?.items ?? [])]
    .sort((a, b) => {
      const scoreFood = (f: FoodItem) => {
        let s = f.healthScore;
        const pDensity =
          (f.nutritionPerServing.protein * 4) /
          Math.max(1, f.nutritionPerServing.calories);
        if (remainingProtein > 20 && pDensity >= 0.35) s += 15;
        if (
          remainingCalories > 0 &&
          f.nutritionPerServing.calories <= remainingCalories
        ) {
          s += 10;
        }
        if (fitnessGoal === 'cut' && f.nutritionPerServing.calories <= 280) {
          s += 8;
        }
        if (fitnessGoal === 'bulk' && f.nutritionPerServing.calories >= 220) {
          s += 8;
        }
        return s;
      };
      return scoreFood(b) - scoreFood(a);
    })
    .slice(0, 8);

  const quickAdd = (food: FoodItem) => {
    const slot: MealCategory = food.category;
    createLog.mutate({
      date,
      mealType: slot,
      foodId: food._id,
      grams: food.servingSizeGrams,
      optimisticFood: food,
    });
  };

  const getSmartMatchBadge = (food: FoodItem) => {
    const pRatio =
      (food.nutritionPerServing.protein * 4) /
      Math.max(1, food.nutritionPerServing.calories);
    if (remainingProtein > 15 && pRatio >= 0.45) {
      return 'High Protein Match';
    }
    if (
      remainingCalories > 0 &&
      food.nutritionPerServing.calories <= remainingCalories
    ) {
      return fitnessGoal === 'cut' ? 'Cut Budget Fit' : 'Macro Fit';
    }
    return `Score ${food.healthScore}/100`;
  };

  return (
    <GlassCard className="p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-slate-500">
            Goal-Calibrated Bio-Fuel ({fitnessGoal.toUpperCase()})
          </p>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mt-0.5">
            <Sparkles className="w-4 h-4 text-lime-600" />
            Recommended Foods for Remaining Budget
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TAG_FILTERS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                selectedTag === tag
                  ? 'bg-cyan-50 text-cyan-700 border border-cyan-300'
                  : 'bg-slate-100 text-slate-600 border border-slate-200 hover:text-slate-900'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {foods.map((food) => (
            <motion.div
              key={food._id}
              whileHover={{ y: -2 }}
              className="rounded-xl bg-white/90 border border-slate-200/90 hover:border-lime-500/60 p-3.5 flex flex-col justify-between gap-3 transition shadow-sm"
            >
              <div>
                <MealCategoryHeader category={food.category} />
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-mono text-slate-500">
                    {food.servingSizeGrams}g · {food.brand}
                  </span>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-lime-50 border border-lime-200 text-lime-700 shrink-0">
                    {getSmartMatchBadge(food)}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 mt-1.5 line-clamp-2">
                  {food.name}
                </h3>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono font-medium">
                  <span className="text-cyan-700">
                    P:{food.nutritionPerServing.protein}g
                  </span>
                  <span className="text-purple-700">
                    C:{food.nutritionPerServing.carbs}g
                  </span>
                  <span className="text-amber-600">
                    F:{food.nutritionPerServing.fat}g
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-xs font-mono font-bold text-slate-900">
                    {food.nutritionPerServing.calories} kcal
                  </span>
                  <button
                    type="button"
                    onClick={() => quickAdd(food)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-lime-100 hover:bg-[#A3E635] text-lime-800 hover:text-slate-950 text-xs font-bold transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Log
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </GlassCard>
  );
}
