import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Coffee,
  Droplets,
  Moon,
  Pencil,
  Plus,
  Sun,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  useDeleteMealLog,
  useUpdateMealLog,
  useUpdateWaterIntake,
} from '../../hooks/useNutrition';
import { calculateWaterTargetMl } from '../../lib/nutrition';
import { useAppStore } from '../../store/useAppStore';
import type { ActivityLevel, MealCategory, MealLogEntry } from '../../types';
import { GlassCard } from '../ui/GlassCard';

interface MealSlotTimelineProps {
  date: string;
  logs: MealLogEntry[];
  waterIntakeMl: number;
  weightKg?: number;
  activityLevel?: ActivityLevel;
}

const SLOTS: Array<{
  type: MealCategory;
  icon: typeof Coffee;
  accent: string;
  bg: string;
  border: string;
  timeWindow: string;
}> = [
  {
    type: 'Breakfast',
    icon: Coffee,
    accent: '#65A30D',
    bg: 'rgba(163, 230, 53, 0.16)',
    border: 'rgba(101, 163, 13, 0.35)',
    timeWindow: '06:00 – 10:30',
  },
  {
    type: 'Lunch',
    icon: Sun,
    accent: '#0891B2',
    bg: 'rgba(6, 182, 212, 0.14)',
    border: 'rgba(8, 145, 178, 0.35)',
    timeWindow: '11:30 – 15:00',
  },
  {
    type: 'Dinner',
    icon: Moon,
    accent: '#7C3AED',
    bg: 'rgba(147, 51, 234, 0.12)',
    border: 'rgba(124, 58, 237, 0.35)',
    timeWindow: '17:30 – 21:30',
  },
  {
    type: 'Snack',
    icon: Zap,
    accent: '#D97706',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(217, 119, 6, 0.35)',
    timeWindow: 'Pre / Post Lift',
  },
];

export function MealSlotTimeline({
  date,
  logs,
  waterIntakeMl,
  weightKg = 75,
  activityLevel = 'moderate',
}: MealSlotTimelineProps) {
  const openQuickLog = useAppStore((s) => s.openQuickLog);
  const deleteLog = useDeleteMealLog(date);
  const updateLog = useUpdateMealLog(date);
  const updateWater = useUpdateWaterIntake(date);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('1');

  const startEdit = (log: MealLogEntry) => {
    setEditingId(log._id);
    if (log.foodId) {
      setEditValue(
        String(Math.round(log.quantityMultiplier * log.foodId.servingSizeGrams)),
      );
    } else {
      setEditValue(String(log.quantityMultiplier));
    }
  };

  const commitEdit = (log: MealLogEntry) => {
    const val = Number(editValue);
    if (!Number.isFinite(val) || val <= 0) {
      setEditingId(null);
      return;
    }
    if (log.foodId) {
      updateLog.mutate({ id: log._id, grams: val });
    } else {
      updateLog.mutate({ id: log._id, quantityMultiplier: val });
    }
    setEditingId(null);
  };

  const waterTargetMl = calculateWaterTargetMl(weightKg, activityLevel);
  const waterPct = Math.min(100, Math.round((waterIntakeMl / waterTargetMl) * 100));

  return (
    <div className="space-y-4">
      {/* Hydration Telemetry Strip */}
      <GlassCard className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-200 flex items-center justify-center text-cyan-600">
            <Droplets className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-slate-500">
              Hydration Telemetry
            </p>
            <p className="text-sm font-bold text-slate-900 font-mono">
              {waterIntakeMl} ml{' '}
              <span className="text-slate-500 font-normal">
                / {waterTargetMl} ml ({waterPct}%)
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {[250, 500].map((inc) => (
            <button
              key={inc}
              type="button"
              onClick={() => updateWater.mutate(waterIntakeMl + inc)}
              className="px-3 py-1.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-700 text-xs font-mono font-semibold transition"
            >
              +{inc}ml
            </button>
          ))}
          {waterIntakeMl >= 250 && (
            <button
              type="button"
              onClick={() =>
                updateWater.mutate(Math.max(0, waterIntakeMl - 250))
              }
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-mono transition"
            >
              -250ml
            </button>
          )}
        </div>
      </GlassCard>

      {/* 4 Meal Slot Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {SLOTS.map((slot) => {
          const Icon = slot.icon;
          const slotLogs = logs.filter((l) => l.mealType === slot.type);
          const slotCal = slotLogs.reduce(
            (acc, l) => acc + l.loggedNutrition.calories,
            0,
          );
          const slotPro =
            Math.round(
              slotLogs.reduce((acc, l) => acc + l.loggedNutrition.protein, 0) *
                10,
            ) / 10;

          return (
            <GlassCard key={slot.type} className="p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center border"
                      style={{
                        backgroundColor: slot.bg,
                        borderColor: slot.border,
                        color: slot.accent,
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {slot.type}
                      </h3>
                      <p className="text-[11px] font-mono text-slate-500">
                        {slot.timeWindow}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="text-right font-mono">
                      <p className="text-xs font-bold text-slate-900">
                        {slotCal} kcal
                      </p>
                      <p className="text-[10px] text-cyan-700 font-semibold">
                        {slotPro}g P
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openQuickLog(slot.type)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-[#A3E635] border border-slate-200 hover:border-lime-500 text-slate-700 hover:text-slate-950 transition"
                      title={`Log ${slot.type}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  <AnimatePresence initial={false}>
                    {slotLogs.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3 text-center">
                        No entries logged for {slot.type.toLowerCase()}.
                      </p>
                    ) : (
                      slotLogs.map((log) => {
                        const title = log.foodId
                          ? log.foodId.name
                          : log.mealId
                            ? log.mealId.name
                            : 'Logged Entry';
                        const qtyLabel = log.foodId
                          ? `${Math.round(
                              log.quantityMultiplier *
                                log.foodId.servingSizeGrams,
                            )}g`
                          : `${log.quantityMultiplier}x serving`;
                        const isEditing = editingId === log._id;

                        return (
                          <motion.div
                            key={log._id}
                            layout
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50/90 border border-slate-200/80 hover:border-slate-300 transition"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {title}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500">
                                {qtyLabel} ·{' '}
                                <span className="text-cyan-700">
                                  P:{log.loggedNutrition.protein}g
                                </span>{' '}
                                <span className="text-purple-700">
                                  C:{log.loggedNutrition.carbs}g
                                </span>{' '}
                                <span className="text-amber-600">
                                  F:{log.loggedNutrition.fat}g
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isEditing ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    min={1}
                                    value={editValue}
                                    onChange={(e) => setEditValue(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') commitEdit(log);
                                    }}
                                    className="w-16 px-1.5 py-1 rounded bg-white border border-lime-600 text-xs font-mono text-slate-900 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => commitEdit(log)}
                                    className="p-1 rounded-lg bg-[#A3E635] text-slate-950"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <span className="text-xs font-mono font-bold text-slate-900 mr-1">
                                    {log.loggedNutrition.calories} kcal
                                  </span>
                                  {!log._id.startsWith('optimistic-') && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => startEdit(log)}
                                        className="p-1 rounded-lg text-slate-400 hover:text-cyan-700 hover:bg-cyan-50 transition"
                                        title="Edit portion"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => deleteLog.mutate(log._id)}
                                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                        title="Delete log"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          </motion.div>
                        );
                      })
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
