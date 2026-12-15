import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Cpu, Shield, UserCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { calculateMifflinStJeorTargets } from '../lib/nutrition';
import { useAppStore } from '../store/useAppStore';
import type {
  ActivityLevel,
  FitnessGoal,
  Gender,
  TrainerSummary,
  User,
  UserRole,
} from '../types';
import { GlassCard } from '../components/ui/GlassCard';
import { GymNutritionBackdrop } from '../components/theme/GymNutritionArtwork';

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'member' | 'trainer'>('member');
  const [assignedTrainerId, setAssignedTrainerId] = useState<string>('');
  const [trainers, setTrainers] = useState<TrainerSummary[]>([]);

  const [age, setAge] = useState(27);
  const [gender, setGender] = useState<Gender>('male');
  const [heightCm, setHeightCm] = useState(178);
  const [weightKg, setWeightKg] = useState(78);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('active');
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>('cut');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const setUser = useAppStore((s) => s.setUser);
  const addToast = useAppStore((s) => s.addToast);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get<{ success: boolean; data: TrainerSummary[] }>('/users/trainers')
      .then((res) => setTrainers(res.data.data))
      .catch(() => undefined);
  }, []);

  const preview = calculateMifflinStJeorTargets({
    age,
    gender,
    heightCm,
    weightKg,
    activityLevel,
    fitnessGoal,
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await api.post<{
          success: boolean;
          data: { user: User };
        }>('/auth/login', { email, password });
        setUser(res.data.data.user);
        addToast({
          title: 'Biometric Link Established',
          description: `Welcome back, ${res.data.data.user.name}.`,
          variant: 'lime',
        });
        navigate('/');
      } else {
        const res = await api.post<{
          success: boolean;
          data: { user: User };
        }>('/auth/register', {
          name,
          email,
          password,
          role: role as UserRole,
          assignedTrainerId:
            role === 'member' && assignedTrainerId ? assignedTrainerId : null,
          biometrics: {
            age,
            gender,
            heightCm,
            weightKg,
            activityLevel,
            fitnessGoal,
          },
        });
        setUser(res.data.data.user);
        addToast({
          title: 'Profile Calibrated',
          description: `Daily target set to ${res.data.data.user.dailyTargets.calories} kcal.`,
          variant: 'cyan',
        });
        navigate('/');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const quickFillDemo = (demoEmail: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Aether123!');
    setError('');
  };

  return (
    <div className="relative min-h-screen bg-[#F8F9FA] biometric-grid-bg flex items-center justify-center p-4 md:p-8">
      <GymNutritionBackdrop />
      <div className="relative z-10 max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Hero Branding */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          className="lg:col-span-5 flex flex-col justify-between p-6 md:p-8 glass-panel rounded-3xl"
        >
          <div className="space-y-4">
            <div className="rounded-2xl bg-white border border-slate-200/90 p-4 flex flex-col items-center text-center shadow-sm">
              <img
                src="/logo.jpg"
                alt="Eat To Train — Fuel Your Workout"
                className="w-44 h-44 object-contain"
              />
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 leading-tight">
              <span className="text-orange-500">EAT</span>{' '}
              <span className="text-cyan-600">TO</span>{' '}
              <span className="text-emerald-600">TRAIN</span>{' '}
              <span className="block text-base font-semibold text-slate-600 mt-1">
                Fuel Your Workout · Biometric Nutrition
              </span>
            </h1>

            <p className="text-sm text-slate-600 leading-relaxed">
              Real-time caloric telemetry, Atwater-verified macro engineering,
              and live trainer-athlete diet protocol synchronization.
            </p>

            <div className="space-y-3 pt-1">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-white/80 border border-slate-200/80 shadow-sm">
                <Cpu className="w-5 h-5 text-cyan-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Mifflin-St Jeor Auto-Calibration
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Dynamic BMR, TDEE, and Atwater-aligned macro splits.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-white/80 border border-slate-200/80 shadow-sm">
                <UserCheck className="w-5 h-5 text-lime-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Live WebSocket Trainer Link
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Instant adherence telemetry, plan assignments, and feedback.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
              Seeded Demo Credentials (Pass: Aether123!)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => quickFillDemo('alex@aetherfuel.io')}
                className="px-2.5 py-1.5 rounded-lg bg-lime-100 hover:bg-lime-200 border border-lime-300 text-lime-800 text-xs font-mono font-semibold transition"
              >
                Member: Alex (Cut)
              </button>
              <button
                type="button"
                onClick={() => quickFillDemo('elena@aetherfuel.io')}
                className="px-2.5 py-1.5 rounded-lg bg-purple-100 hover:bg-purple-200 border border-purple-300 text-purple-800 text-xs font-mono font-semibold transition"
              >
                Member: Elena (Bulk)
              </button>
              <button
                type="button"
                onClick={() => quickFillDemo('trainer@aetherfuel.io')}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-100 hover:bg-cyan-200 border border-cyan-300 text-cyan-800 text-xs font-mono font-semibold transition"
              >
                Trainer: Marcus
              </button>
            </div>
          </div>
        </motion.div>

        {/* Right Form Card */}
        <GlassCard elevated className="lg:col-span-7 p-6 md:p-8 rounded-3xl">
          <div className="flex items-center justify-between mb-6">
            <div className="flex p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                  mode === 'login'
                    ? 'bg-[#A3E635] text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                  mode === 'register'
                    ? 'bg-[#22D3EE] text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Biometric ID
              </button>
            </div>
            <Shield className="w-5 h-5 text-slate-400" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 font-medium mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Vance"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-cyan-600"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 font-medium mb-1">
                    Account Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as 'member' | 'trainer')
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-cyan-600"
                  >
                    <option value="member">Gym Member</option>
                    <option value="trainer">Certified Trainer</option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 font-medium mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="athlete@aetherfuel.io"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-lime-600"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 font-medium mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-lime-600"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <p className="text-xs font-mono uppercase tracking-wider text-cyan-700 font-semibold">
                  Biometric Calibration (Mifflin-St Jeor)
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Age
                    </label>
                    <input
                      type="number"
                      min={13}
                      max={120}
                      value={age}
                      onChange={(e) => setAge(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Gender
                    </label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Height (cm)
                    </label>
                    <input
                      type="number"
                      min={100}
                      max={260}
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Weight (kg)
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={350}
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Activity Level
                    </label>
                    <select
                      value={activityLevel}
                      onChange={(e) =>
                        setActivityLevel(e.target.value as ActivityLevel)
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                    >
                      <option value="sedentary">Sedentary (1.2x)</option>
                      <option value="light">Light Training (1.375x)</option>
                      <option value="moderate">Moderate 3-5d (1.55x)</option>
                      <option value="active">Active 5-6d (1.725x)</option>
                      <option value="athlete">Athlete 2x/day (1.9x)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Fitness Goal
                    </label>
                    <select
                      value={fitnessGoal}
                      onChange={(e) =>
                        setFitnessGoal(e.target.value as FitnessGoal)
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                    >
                      <option value="cut">Fat Loss / Cut (-500 kcal)</option>
                      <option value="maintain">Recomp / Maintain</option>
                      <option value="bulk">Lean Hypertrophy (+350 kcal)</option>
                    </select>
                  </div>
                </div>

                {role === 'member' && trainers.length > 0 && (
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Assigned Trainer (Optional)
                    </label>
                    <select
                      value={assignedTrainerId}
                      onChange={(e) => setAssignedTrainerId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                    >
                      <option value="">Auto-Assign Lead Trainer</option>
                      {trainers.map((t) => (
                        <option key={t._id} value={t._id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Live BMR / TDEE Preview */}
                <div className="rounded-xl bg-cyan-50 border border-cyan-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-slate-600">
                    BMR: <strong className="text-slate-900">{preview.bmr}</strong>{' '}
                    · TDEE:{' '}
                    <strong className="text-slate-900">{preview.tdee}</strong>
                  </span>
                  <span className="text-lime-700 font-bold">
                    Target: {preview.dailyTargets.calories} kcal (P:
                    {preview.dailyTargets.protein}g · C:
                    {preview.dailyTargets.carbs}g · F:
                    {preview.dailyTargets.fat}g)
                  </span>
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#A3E635] to-[#22D3EE] text-slate-950 font-bold text-sm hover:brightness-95 disabled:opacity-50 transition shadow-neon-lime"
            >
              <span>
                {submitting
                  ? 'Synchronizing...'
                  : mode === 'login'
                    ? 'Enter Biometric Console'
                    : 'Initialize Profile & Enter'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </GlassCard>
      </div>
    </div>
  );
}
