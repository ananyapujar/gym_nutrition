import { motion } from 'framer-motion';
import type { DailyTargets } from '../../types';
import { GlassCard } from '../ui/GlassCard';

interface MacroBarsProps {
  consumed: {
    protein: number;
    carbs: number;
    fat: number;
  };
  targets: DailyTargets;
  macroPercentages: {
    proteinPct: number;
    carbsPct: number;
    fatPct: number;
  };
  weightKg?: number;
}

export function MacroBars({
  consumed,
  targets,
  macroPercentages,
  weightKg,
}: MacroBarsProps) {
  const rows = [
    {
      label: 'Protein',
      value: consumed.protein,
      target: targets.protein,
      pctOfEnergy: macroPercentages.proteinPct,
      color: '#06B6D4',
      bgTrack: 'bg-cyan-100/80',
      unit: 'g',
      extraNote: weightKg
        ? `${(consumed.protein / Math.max(1, weightKg)).toFixed(1)} g/kg`
        : null,
    },
    {
      label: 'Carbohydrates',
      value: consumed.carbs,
      target: targets.carbs,
      pctOfEnergy: macroPercentages.carbsPct,
      color: '#9333EA',
      bgTrack: 'bg-purple-100/80',
      unit: 'g',
      extraNote: null,
    },
    {
      label: 'Dietary Fats',
      value: consumed.fat,
      target: targets.fat,
      pctOfEnergy: macroPercentages.fatPct,
      color: '#F59E0B',
      bgTrack: 'bg-amber-100/80',
      unit: 'g',
      extraNote: null,
    },
  ];

  const hasMacros =
    macroPercentages.proteinPct +
      macroPercentages.carbsPct +
      macroPercentages.fatPct ===
    100;

  return (
    <GlassCard elevated className="p-5 flex flex-col justify-between space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-slate-500">
            Macronutrient Vectors
          </p>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">
            Biometric Macro Breakdown
          </h2>
        </div>
        <span className="text-[11px] font-mono text-slate-500">
          Atwater Synced
        </span>
      </div>

      <div className="space-y-4">
        {rows.map((row) => {
          const ratio = Math.min(
            100,
            Math.round((row.value / Math.max(1, row.target)) * 100),
          );
          const diff = Math.round((row.target - row.value) * 10) / 10;
          const over = diff < 0;
          return (
            <div key={row.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="font-semibold text-slate-800">
                    {row.label}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">
                    ({row.pctOfEnergy}% kcal)
                  </span>
                  {row.extraNote && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-50 border border-cyan-200 text-cyan-700 font-semibold">
                      {row.extraNote}
                    </span>
                  )}
                </div>
                <div className="font-mono text-right shrink-0">
                  <span className="text-slate-900 font-bold">{row.value}</span>
                  <span className="text-slate-500">
                    {' '}
                    / {row.target}
                    {row.unit}
                  </span>
                  <span
                    className={`ml-2 text-[11px] font-semibold ${
                      over ? 'text-rose-600' : 'text-lime-700'
                    }`}
                  >
                    {over ? `+${Math.abs(diff)}g over` : `${diff}g left`}
                  </span>
                </div>
              </div>

              <div
                className={`h-3 rounded-full overflow-hidden ${row.bgTrack} border border-slate-900/[0.06]`}
              >
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${ratio}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                  className="h-full rounded-full"
                  style={{
                    backgroundColor: over ? '#E11D48' : row.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* 100%-summing Macro Energy Distribution Bar */}
      <div className="pt-3 border-t border-slate-200/80 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-slate-500 uppercase">Caloric Ratio Split</span>
          <span className="text-slate-700 font-medium">
            {hasMacros
              ? `${macroPercentages.proteinPct}% P · ${macroPercentages.carbsPct}% C · ${macroPercentages.fatPct}% F = 100%`
              : 'Log a meal to compute split'}
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-200/70 flex">
          {hasMacros && (
            <>
              <motion.div
                animate={{ width: `${macroPercentages.proteinPct}%` }}
                className="h-full bg-[#06B6D4]"
              />
              <motion.div
                animate={{ width: `${macroPercentages.carbsPct}%` }}
                className="h-full bg-[#9333EA]"
              />
              <motion.div
                animate={{ width: `${macroPercentages.fatPct}%` }}
                className="h-full bg-[#F59E0B]"
              />
            </>
          )}
        </div>
      </div>
    </GlassCard>
  );
}
