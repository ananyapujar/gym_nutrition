import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Zap,
} from 'lucide-react';
import {
  useDailyNutrition,
  useDietPlans,
  useLogPlanMeal,
} from '../hooks/useNutrition';
import {
  calculateAtwaterCalories,
  calculateTargetsFromPlanSplit,
} from '../lib/nutrition';
import { useAppStore } from '../store/useAppStore';
import { LiveChatPanel } from '../components/chat/LiveChatPanel';
import { GlassCard } from '../components/ui/GlassCard';
import { Skeleton } from '../components/ui/Skeleton';

export function DietPlanPage() {
  const user = useAppStore((s) => s.user);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);

  const { data: plans, isLoading } = useDietPlans();
  const { data: dailySummary } = useDailyNutrition(selectedDate);
  const logPlanMeal = useLogPlanMeal(selectedDate);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  const activePlansList = (plans ?? []).filter((p) => p.status === 'active');
  const isTrainerViewing = user?.role === 'trainer' || user?.role === 'admin';
  const selectablePlans = isTrainerViewing
    ? (plans ?? [])
    : activePlansList.length > 0
      ? activePlansList
      : (plans ?? []);
  const activePlan =
    selectablePlans.find((p) => p._id === selectedPlanId) ??
    selectablePlans[0] ??
    null;

  if (!activePlan) {
    return (
      <div className="space-y-4">
        <GlassCard className="p-8 text-center space-y-3">
          <ClipboardList className="w-10 h-10 text-cyan-600 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">
            No Active Diet Protocol Assigned
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {isTrainerViewing
              ? 'Open the Trainer Dash to build and assign a customized protocol to your athletes.'
              : 'Once your assigned trainer publishes your protocol, it will appear here instantaneously via WebSocket sync.'}
          </p>
        </GlassCard>

        {!isTrainerViewing && user?.assignedTrainerId && (
          <GlassCard elevated className="p-5 flex flex-col h-[420px]">
            <LiveChatPanel
              partnerId={user.assignedTrainerId}
              partnerName="Assigned Coach"
              partnerOnline={Boolean(onlineUserIds[user.assignedTrainerId])}
              heightClass="flex-1"
            />
          </GlassCard>
        )}
      </div>
    );
  }

  const trainerObj =
    typeof activePlan.trainerId === 'object' ? activePlan.trainerId : null;
  const memberObj =
    typeof activePlan.memberId === 'object' ? activePlan.memberId : null;
  const recipientObj = isTrainerViewing ? memberObj : trainerObj;
  const recipientId =
    recipientObj?._id ?? (!isTrainerViewing ? user?.assignedTrainerId ?? '' : '');
  const recipientName =
    recipientObj?.name ?? (isTrainerViewing ? 'Athlete' : 'Assigned Coach');
  const recipientOnline = recipientId
    ? Boolean(onlineUserIds[recipientId])
    : false;

  const targetGrams = calculateTargetsFromPlanSplit(
    activePlan.targetCalories,
    activePlan.macroSplit,
  );

  const scheduledTotals = activePlan.scheduledMeals.reduce(
    (acc, slot) => {
      for (const rf of slot.recommendedFoods) {
        if (!rf.foodId) continue;
        acc.p += rf.foodId.nutritionPerServing.protein * rf.quantity;
        acc.c += rf.foodId.nutritionPerServing.carbs * rf.quantity;
        acc.f += rf.foodId.nutritionPerServing.fat * rf.quantity;
      }
      return acc;
    },
    { p: 0, c: 0, f: 0 },
  );
  const totalScheduledCalories = calculateAtwaterCalories(
    scheduledTotals.p,
    scheduledTotals.c,
    scheduledTotals.f,
  );

  return (
    <div className="space-y-6">
      {selectablePlans.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {selectablePlans.map((p) => {
            const mName =
              typeof p.memberId === 'object' ? p.memberId.name : p.title;
            const active = p._id === activePlan._id;
            return (
              <button
                key={p._id}
                type="button"
                onClick={() => setSelectedPlanId(p._id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  active
                    ? 'bg-[#A3E635] text-slate-950 border-lime-500 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                }`}
              >
                {mName} · {p.goalType.toUpperCase()}
              </button>
            );
          })}
        </div>
      )}

      {/* Plan Header */}
      <GlassCard elevated className="p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase bg-lime-100 text-lime-800 border border-lime-300 font-semibold">
                {activePlan.status} · {activePlan.goalType}
              </span>
              {recipientObj && (
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      recipientOnline ? 'bg-lime-500 animate-pulse' : 'bg-slate-400'
                    }`}
                  />
                  {isTrainerViewing ? 'Athlete' : 'Coach'}: {recipientName} (
                  {recipientOnline ? 'Online' : 'Offline'})
                </span>
              )}
              <span className="text-xs font-mono text-slate-500">
                Scheduled: {totalScheduledCalories} kcal
              </span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-2">
              {activePlan.title}
            </h1>
            {activePlan.notes && (
              <p className="text-sm text-slate-600 mt-1">{activePlan.notes}</p>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center font-mono">
              <p className="text-[10px] text-slate-500 uppercase">Target</p>
              <p className="text-lg font-extrabold text-lime-700">
                {activePlan.targetCalories} kcal
              </p>
            </div>
            <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs space-y-0.5 font-semibold">
              <p className="text-cyan-700">
                Protein: {activePlan.macroSplit.proteinPct}% ({targetGrams.protein}g)
              </p>
              <p className="text-purple-700">
                Carbs: {activePlan.macroSplit.carbsPct}% ({targetGrams.carbs}g)
              </p>
              <p className="text-amber-600">
                Fat: {activePlan.macroSplit.fatPct}% ({targetGrams.fat}g)
              </p>
            </div>
          </div>
        </div>

        {/* 100%-sum Macro Split Bar */}
        <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-200/80 flex">
          <div
            style={{ width: `${activePlan.macroSplit.proteinPct}%` }}
            className="h-full bg-[#06B6D4]"
          />
          <div
            style={{ width: `${activePlan.macroSplit.carbsPct}%` }}
            className="h-full bg-[#9333EA]"
          />
          <div
            style={{ width: `${activePlan.macroSplit.fatPct}%` }}
            className="h-full bg-[#F59E0B]"
          />
        </div>
      </GlassCard>

      {/* Scheduled Meals + 1-Click Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          {activePlan.scheduledMeals.map((slot) => {
            const slotTotals = slot.recommendedFoods.reduce(
              (acc, rf) => {
                if (!rf.foodId) return acc;
                const p = rf.foodId.nutritionPerServing.protein * rf.quantity;
                const c = rf.foodId.nutritionPerServing.carbs * rf.quantity;
                const f = rf.foodId.nutritionPerServing.fat * rf.quantity;
                return {
                  p: acc.p + p,
                  c: acc.c + c,
                  f: acc.f + f,
                };
              },
              { p: 0, c: 0, f: 0 },
            );
            const slotCal = calculateAtwaterCalories(
              slotTotals.p,
              slotTotals.c,
              slotTotals.f,
            );
            const loggedInSlot = (dailySummary?.logs ?? []).filter(
              (l) => l.mealType === slot.mealType,
            );
            const alreadyLoggedToday = loggedInSlot.length > 0;

            return (
              <GlassCard key={slot.mealType} className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">
                        {slot.mealType} Protocol
                      </h3>
                      {alreadyLoggedToday && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-lime-100 border border-lime-300 text-lime-800 font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          Logged ({loggedInSlot.length})
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-slate-500">
                      {slotCal} kcal · P:{Math.round(slotTotals.p)}g · C:
                      {Math.round(slotTotals.c)}g · F:{Math.round(slotTotals.f)}g
                    </p>
                  </div>

                  {user?.role === 'member' && (
                    <button
                      type="button"
                      disabled={logPlanMeal.isPending}
                      onClick={() =>
                        logPlanMeal.mutate({
                          dietPlanId: activePlan._id,
                          mealType: slot.mealType,
                          date: selectedDate,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs disabled:opacity-50 transition ${
                        alreadyLoggedToday
                          ? 'bg-slate-100 hover:bg-lime-100 text-slate-700 border border-slate-200'
                          : 'bg-[#A3E635] text-slate-950 hover:brightness-95 shadow-neon-lime'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {alreadyLoggedToday
                        ? 'Log Plan Meal Again'
                        : 'Log Entire Plan Meal'}
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {slot.recommendedFoods.map((rf, idx) => {
                    const food = rf.foodId;
                    if (!food) return null;
                    const grams = Math.round(food.servingSizeGrams * rf.quantity);
                    const kcal = Math.round(
                      food.nutritionPerServing.calories * rf.quantity,
                    );
                    return (
                      <div
                        key={`${food._id}-${idx}`}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                          <span className="font-medium text-slate-900 truncate">
                            {food.name}
                          </span>
                        </div>
                        <span className="font-mono text-slate-500 shrink-0">
                          {rf.quantity}x ({grams}g · {kcal} kcal)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            );
          })}
        </div>

        {/* Live Trainer Feedback Thread */}
        <GlassCard
          elevated
          className="lg:col-span-5 p-5 flex flex-col h-[540px]"
        >
          <LiveChatPanel
            partnerId={recipientId}
            partnerName={recipientName}
            partnerOnline={recipientOnline}
            heightClass="flex-1"
          />
        </GlassCard>
      </div>
    </div>
  );
}
