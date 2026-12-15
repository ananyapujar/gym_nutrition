import { Activity, AlertCircle, Dumbbell } from 'lucide-react';
import { FoodGrid } from '../components/dashboard/FoodGrid';
import { MacroBars } from '../components/dashboard/MacroBars';
import { MealSlotTimeline } from '../components/dashboard/MealSlotTimeline';
import { TelemetryRing } from '../components/dashboard/TelemetryRing';
import { GlassCard } from '../components/ui/GlassCard';
import { Skeleton } from '../components/ui/Skeleton';
import { useDailyNutrition } from '../hooks/useNutrition';
import { useAppStore } from '../store/useAppStore';
import { gymNutritionTheme } from '../theme/gymNutritionTheme';

export function DashboardPage() {
  const user = useAppStore((s) => s.user);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const { data, isLoading, isError, refetch } = useDailyNutrition(selectedDate);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Skeleton className="lg:col-span-5 h-80" />
          <Skeleton className="lg:col-span-7 h-80" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <GlassCard className="p-8 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
        <p className="text-sm text-slate-600">
          Unable to load daily biometric telemetry.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-4 py-2 rounded-xl bg-[#A3E635] text-slate-950 text-xs font-bold"
        >
          Retry Sync
        </button>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-white via-lime-50/40 to-cyan-50/50">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-cyan-700 font-semibold flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" />
            Biometric Telemetry Console
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            {user?.name}&apos;s Daily Nutrition
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          {user && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold ${
                gymNutritionTheme.goals[user.biometrics.fitnessGoal].badgeClass
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5" />
              {gymNutritionTheme.goals[user.biometrics.fitnessGoal].label}
            </span>
          )}
          <span className="px-3 py-1.5 rounded-xl bg-white/90 border border-slate-200 text-slate-600">
            Weight:{' '}
            <strong className="text-slate-900">
              {user?.biometrics.weightKg} kg
            </strong>
          </span>
          {user && (
            <span className="px-3 py-1.5 rounded-xl bg-white/90 border border-slate-200 text-slate-600">
              Pro/kg:{' '}
              <strong className="text-cyan-700">
                {(data.record.totalProtein / Math.max(1, user.biometrics.weightKg)).toFixed(1)}g
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* Hero Telemetry Ring + Macro Breakdown Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5">
          <TelemetryRing
            consumedCalories={data.record.totalCalories}
            targetCalories={data.targets.calories}
            adherenceScore={data.record.adherenceScore}
            remainingCalories={data.remainingCalories}
            isSurplus={data.isSurplus}
          />
        </div>
        <div className="lg:col-span-7">
          <MacroBars
            consumed={{
              protein: data.record.totalProtein,
              carbs: data.record.totalCarbs,
              fat: data.record.totalFat,
            }}
            targets={data.targets}
            macroPercentages={data.macroPercentages}
            weightKg={user?.biometrics.weightKg}
          />
        </div>
      </div>

      {/* Meal Slot Timeline + Hydration */}
      <MealSlotTimeline
        date={selectedDate}
        logs={data.logs}
        waterIntakeMl={data.record.waterIntakeMl}
        weightKg={user?.biometrics.weightKg}
        activityLevel={user?.biometrics.activityLevel}
      />

      {/* Curated & Recommended Food Grid */}
      <FoodGrid
        date={selectedDate}
        fitnessGoal={user?.biometrics.fitnessGoal}
        remainingCalories={data.remainingCalories}
        remainingProtein={data.targets.protein - data.record.totalProtein}
      />
    </div>
  );
}
