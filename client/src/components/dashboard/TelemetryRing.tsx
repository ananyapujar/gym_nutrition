import { motion } from 'framer-motion';
import { Flame, ShieldCheck, AlertTriangle } from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';

interface TelemetryRingProps {
  consumedCalories: number;
  targetCalories: number;
  adherenceScore: number;
  remainingCalories: number;
  isSurplus: boolean;
}

export function TelemetryRing({
  consumedCalories,
  targetCalories,
  adherenceScore,
  remainingCalories,
  isSurplus,
}: TelemetryRingProps) {
  const safeTarget = Math.max(1, targetCalories);
  const rawPct = Math.round((consumedCalories / safeTarget) * 100);
  const visualRatio = Math.min(1, consumedCalories / safeTarget);

  const size = 210;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - visualRatio);

  const accentColor = isSurplus ? '#E11D48' : '#65A30D';

  return (
    <GlassCard
      elevated
      className={`p-5 flex flex-col justify-between relative overflow-hidden ${
        isSurplus ? 'border-rose-300 shadow-neon-crimson' : ''
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-slate-500">
            Energy Telemetry
          </p>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">
            Caloric Intake Ring
          </h2>
        </div>
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-semibold border ${
            isSurplus
              ? 'bg-rose-50 border-rose-200 text-rose-600'
              : 'bg-lime-50 border-lime-300 text-lime-700'
          }`}
        >
          {isSurplus ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>SURPLUS</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{adherenceScore}% ADHERENCE</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-center my-2 relative">
        <svg width={size} height={size} className="-rotate-90">
          <defs>
            <linearGradient id="ringGradLime" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#84CC16" />
              <stop offset="100%" stopColor="#06B6D4" />
            </linearGradient>
            <linearGradient id="ringGradSurplus" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>

          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(15,23,42,0.08)"
            strokeWidth={strokeWidth}
          />

          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={isSurplus ? 'url(#ringGradSurplus)' : 'url(#ringGradLime)'}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <Flame className="w-5 h-5 mb-1" style={{ color: accentColor }} />
          <span className="text-3xl font-extrabold font-mono text-slate-900 tracking-tight">
            {consumedCalories.toLocaleString()}
          </span>
          <span className="text-xs font-mono text-slate-500">
            / {targetCalories.toLocaleString()} kcal
          </span>
          <span
            className="mt-1.5 text-xs font-bold font-mono px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200"
            style={{ color: accentColor }}
          >
            {rawPct}% Complete
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-200/80">
        <div className="rounded-xl bg-slate-50/90 px-3 py-2 border border-slate-200/80">
          <p className="text-[10px] font-mono uppercase text-slate-500">
            {isSurplus ? 'Surplus Delta' : 'Remaining Budget'}
          </p>
          <p
            className={`text-sm font-bold font-mono mt-0.5 ${
              isSurplus ? 'text-rose-600' : 'text-lime-700'
            }`}
          >
            {isSurplus
              ? `+${Math.abs(remainingCalories)} kcal`
              : `${remainingCalories} kcal`}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50/90 px-3 py-2 border border-slate-200/80">
          <p className="text-[10px] font-mono uppercase text-slate-500">
            Daily Target
          </p>
          <p className="text-sm font-bold font-mono text-slate-900 mt-0.5">
            {targetCalories} kcal
          </p>
        </div>
      </div>
    </GlassCard>
  );
}
