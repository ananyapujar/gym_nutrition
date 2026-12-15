import { motion } from 'framer-motion';
import { Coffee, Dumbbell, Moon, Sun, Zap } from 'lucide-react';
import { gymNutritionTheme } from '../../theme/gymNutritionTheme';
import type { MealCategory } from '../../types';

export function GymNutritionBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0"
    >
      {/* Top-right gym weight plate & biometric telemetry rings */}
      <svg
        viewBox="0 0 400 400"
        className="absolute -top-24 -right-24 w-[420px] h-[420px] opacity-[0.28]"
      >
        <defs>
          <linearGradient id="bgPlateGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#84CC16" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <circle
          cx="200"
          cy="200"
          r="165"
          fill="none"
          stroke="url(#bgPlateGrad)"
          strokeWidth="18"
          strokeDasharray="18 10"
        />
        <circle
          cx="200"
          cy="200"
          r="122"
          fill="none"
          stroke="rgba(8, 145, 178, 0.22)"
          strokeWidth="2"
        />
        <circle
          cx="200"
          cy="200"
          r="74"
          fill="rgba(163, 230, 53, 0.08)"
          stroke="rgba(132, 204, 22, 0.35)"
          strokeWidth="6"
        />
      </svg>

      {/* Bottom-left nutrition leaf & athletic pulse curves */}
      <svg
        viewBox="0 0 420 320"
        className="absolute -bottom-16 -left-16 w-[440px] h-[340px] opacity-[0.26]"
      >
        <defs>
          <linearGradient id="bgLeafGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9333EA" stopOpacity="0.28" />
            <stop offset="50%" stopColor="#06B6D4" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#84CC16" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <path
          d="M 40 280 C 40 160, 140 80, 260 95 C 245 205, 165 280, 40 280 Z"
          fill="url(#bgLeafGrad)"
        />
        <path
          d="M 45 275 Q 150 185 245 105"
          fill="none"
          stroke="rgba(15, 23, 42, 0.14)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M 110 245 L 155 245 L 172 215 L 190 265 L 210 198 L 228 248 L 250 245 L 360 245"
          fill="none"
          stroke="rgba(8, 145, 178, 0.35)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function GymNutritionHeroGraphic() {
  return (
    <div className="relative rounded-2xl bg-gradient-to-br from-white via-slate-50 to-lime-50/70 border border-slate-200/90 p-4 overflow-hidden shadow-sm">
      <svg
        viewBox="0 0 420 175"
        className="w-full h-auto"
        role="img"
        aria-label="AetherFuel Gym and Nutrition Biometric Illustration"
      >
        <defs>
          <linearGradient id="heroLimeCyan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A3E635" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id="heroVioletAmber" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9333EA" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>

        {/* Subtle Pearl Grid Arcs */}
        <circle
          cx="340"
          cy="86"
          r="66"
          fill="none"
          stroke="rgba(8, 145, 178, 0.14)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <circle
          cx="340"
          cy="86"
          r="48"
          fill="rgba(163, 230, 53, 0.14)"
          stroke="rgba(132, 204, 22, 0.45)"
          strokeWidth="2"
        />

        {/* Stylized Barbell */}
        <g transform="translate(24, 34)">
          <rect x="0" y="18" width="12" height="36" rx="4" fill="#0F172A" />
          <rect x="14" y="12" width="14" height="48" rx="4" fill="#0891B2" />
          <rect x="28" y="31" width="108" height="10" rx="5" fill="#334155" />
          <rect x="136" y="12" width="14" height="48" rx="4" fill="#84CC16" />
          <rect x="152" y="18" width="12" height="36" rx="4" fill="#0F172A" />
        </g>

        {/* Biometric Pulse Line */}
        <motion.path
          d="M 24 134 L 78 134 L 94 114 L 108 150 L 126 104 L 142 138 L 158 134 L 245 134"
          fill="none"
          stroke="url(#heroLimeCyan)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="320"
          initial={{ strokeDashoffset: 240, opacity: 0.6 }}
          animate={{ strokeDashoffset: 0, opacity: 1 }}
          transition={{ duration: 1.4, ease: 'easeOut' }}
        />

        {/* Stylized High-Protein Nutrition Bowl */}
        <g transform="translate(292, 50)">
          <path
            d="M 10 38 C 10 66, 86 66, 86 38 Z"
            fill="#0F172A"
          />
          <ellipse cx="48" cy="38" rx="38" ry="11" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="34" cy="36" r="8" fill="#84CC16" />
          <circle cx="52" cy="34" r="9" fill="#06B6D4" />
          <circle cx="64" cy="39" r="7" fill="#F59E0B" />
          <circle cx="44" cy="40" r="5" fill="#9333EA" />
        </g>

        {/* Floating Macro Indicator Dots */}
        <circle cx="235" cy="52" r="5" fill="#06B6D4" />
        <circle cx="255" cy="70" r="4" fill="#9333EA" />
        <circle cx="242" cy="92" r="4" fill="#F59E0B" />
      </svg>

      <div className="flex items-center justify-between text-[11px] font-mono pt-2 border-t border-slate-200/80">
        <span className="inline-flex items-center gap-1.5 text-slate-700 font-semibold">
          <Dumbbell className="w-3.5 h-3.5 text-lime-700" />
          Strength + Macro Synergy
        </span>
        <span className="text-cyan-700 font-semibold">Atwater 4·4·9</span>
      </div>
    </div>
  );
}

const CATEGORY_ICON: Record<MealCategory, typeof Coffee> = {
  Breakfast: Coffee,
  Lunch: Sun,
  Dinner: Moon,
  Snack: Zap,
};

export function MealCategoryHeader({ category }: { category: MealCategory }) {
  const theme = gymNutritionTheme.mealCategories[category];
  const Icon = CATEGORY_ICON[category];

  return (
    <div
      className={`-mx-3.5 -mt-3.5 mb-2.5 px-3.5 py-2.5 rounded-t-xl bg-gradient-to-r ${theme.gradient} border-b border-slate-200/70 flex items-center justify-between`}
    >
      <span
        className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider ${theme.accentText}`}
      >
        <Icon className="w-3.5 h-3.5" />
        {category}
      </span>
      <span className="text-[10px] font-medium text-slate-600">
        {theme.label}
      </span>
    </div>
  );
}
