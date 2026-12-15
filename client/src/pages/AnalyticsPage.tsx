import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download, Flame, Trophy } from 'lucide-react';
import { useAnalytics } from '../hooks/useNutrition';
import { GlassCard } from '../components/ui/GlassCard';
import { Skeleton } from '../components/ui/Skeleton';

export function AnalyticsPage() {
  const [days, setDays] = useState<7 | 30>(7);
  const { data, isLoading } = useAnalytics(days);

  const handleDownload = (format: 'csv' | 'json') => {
    window.open(`/api/reports/export?days=${days}&format=${format}`, '_blank');
  };

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
    );
  }

  const { summary, series } = data;
  const pct = summary.macroPercentages;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-cyan-700 font-semibold">
            Dynamic MongoDB Aggregation
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-lime-600" />
            Biometric Analytics & Reports
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-1 rounded-xl bg-slate-100 border border-slate-200">
            {([7, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition ${
                  days === d
                    ? 'bg-[#A3E635] text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d}D Window
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleDownload('csv')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-700 transition shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-cyan-600" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => handleDownload('json')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-700 transition shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-purple-600" />
            JSON
          </button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassCard className="p-4">
          <p className="text-[10px] font-mono uppercase text-slate-500">
            Avg Daily Intake
          </p>
          <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
            {summary.avgCalories}{' '}
            <span className="text-xs text-slate-500 font-normal">kcal</span>
          </p>
          <p className="text-xs font-mono text-lime-700 font-semibold mt-1">
            Target ~{summary.avgTargetCalories} kcal
          </p>
        </GlassCard>

        <GlassCard className="p-4">
          <p className="text-[10px] font-mono uppercase text-slate-500">
            Avg Adherence Score
          </p>
          <p className="text-2xl font-extrabold font-mono text-cyan-700 mt-1">
            {summary.avgAdherenceScore}%
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1">
            {summary.loggedDays} / {days} days logged
          </p>
        </GlassCard>

        <GlassCard className="p-4">
          <p className="text-[10px] font-mono uppercase text-slate-500 flex items-center gap-1">
            <Flame className="w-3 h-3 text-lime-600" /> Consistency Streak
          </p>
          <p className="text-2xl font-extrabold font-mono text-lime-700 mt-1">
            {summary.currentStreakDays} days
          </p>
          <p className="text-xs font-mono text-slate-500 mt-1 flex items-center gap-1">
            <Trophy className="w-3 h-3 text-amber-500" /> Best:{' '}
            {summary.longestStreakDays}d
          </p>
        </GlassCard>

        <GlassCard className="p-4">
          <p className="text-[10px] font-mono uppercase text-slate-500">
            Period Macro Split (100%)
          </p>
          <p className="text-sm font-mono font-bold text-slate-900 mt-2">
            <span className="text-cyan-700">P:{pct.proteinPct}%</span> ·{' '}
            <span className="text-purple-700">C:{pct.carbsPct}%</span> ·{' '}
            <span className="text-amber-600">F:{pct.fatPct}%</span>
          </p>
          <div className="h-2 w-full rounded-full overflow-hidden bg-slate-200/80 flex mt-2.5">
            {pct.proteinPct + pct.carbsPct + pct.fatPct === 100 && (
              <>
                <div
                  style={{ width: `${pct.proteinPct}%` }}
                  className="bg-[#06B6D4]"
                />
                <div
                  style={{ width: `${pct.carbsPct}%` }}
                  className="bg-[#9333EA]"
                />
                <div
                  style={{ width: `${pct.fatPct}%` }}
                  className="bg-[#F59E0B]"
                />
              </>
            )}
          </div>
        </GlassCard>
      </div>

      {/* Chart 1: Target vs Actual Calories */}
      <GlassCard elevated className="p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Target vs. Actual Calories ({days} Days)
          </h2>
          <p className="text-xs text-slate-500">
            Lime bars show actual intake against dashed Cyan caloric targets.
          </p>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series}>
              <CartesianGrid
                stroke="rgba(15,23,42,0.08)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="label"
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
              />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(255, 255, 255, 0.96)',
                  border: '1px solid rgba(15, 23, 42, 0.12)',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#0f172a',
                  boxShadow: '0 10px 30px rgba(15, 23, 42, 0.08)',
                }}
              />
              <Legend />
              <Bar
                dataKey="actualCalories"
                name="Actual kcal"
                fill="#84CC16"
                radius={[6, 6, 0, 0]}
              />
              <Line
                type="monotone"
                dataKey="targetCalories"
                name="Target kcal"
                stroke="#0891B2"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>

      {/* Chart 2: Macro Area Trends */}
      <GlassCard elevated className="p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Macronutrient Intake Trajectory (g)
          </h2>
          <p className="text-xs text-slate-500">
            Daily Protein, Carbohydrates, and Dietary Fat trends.
          </p>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series}>
              <defs>
                <linearGradient id="proFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="carbFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#9333EA" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#9333EA" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="fatFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="rgba(15,23,42,0.08)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="label"
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
              />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(255, 255, 255, 0.96)',
                  border: '1px solid rgba(15, 23, 42, 0.12)',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#0f172a',
                  boxShadow: '0 10px 30px rgba(15, 23, 42, 0.08)',
                }}
              />
              <Legend />
              <Area
                type="monotone"
                dataKey="protein"
                name="Protein (g)"
                stroke="#0891B2"
                fill="url(#proFill)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="carbs"
                name="Carbs (g)"
                stroke="#9333EA"
                fill="url(#carbFill)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="fat"
                name="Fat (g)"
                stroke="#D97706"
                fill="url(#fatFill)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>
    </div>
  );
}
