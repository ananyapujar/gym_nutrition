import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Cpu, Save, UserCircle2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { calculateMifflinStJeorTargets } from '../lib/nutrition';
import { useAppStore } from '../store/useAppStore';
import type {
  ActivityLevel,
  FitnessGoal,
  Gender,
  TrainerSummary,
  User,
} from '../types';
import { GlassCard } from '../components/ui/GlassCard';

export function ProfilePage() {
  const user = useAppStore((s) => s.user);
  const setUser = useAppStore((s) => s.setUser);
  const addToast = useAppStore((s) => s.addToast);
  const qc = useQueryClient();

  const [name, setName] = useState(user?.name ?? '');
  const [age, setAge] = useState(user?.biometrics.age ?? 26);
  const [gender, setGender] = useState<Gender>(user?.biometrics.gender ?? 'male');
  const [heightCm, setHeightCm] = useState(user?.biometrics.heightCm ?? 175);
  const [weightKg, setWeightKg] = useState(user?.biometrics.weightKg ?? 75);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    user?.biometrics.activityLevel ?? 'moderate',
  );
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>(
    user?.biometrics.fitnessGoal ?? 'maintain',
  );
  const [assignedTrainerId, setAssignedTrainerId] = useState<string>(
    user?.assignedTrainerId ?? '',
  );
  const [trainers, setTrainers] = useState<TrainerSummary[]>([]);
  const [saving, setSaving] = useState(false);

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

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.patch<{
        success: boolean;
        data: { user: User };
      }>('/users/profile', {
        name,
        assignedTrainerId:
          user?.role === 'member' ? assignedTrainerId || null : undefined,
        biometrics: {
          age,
          gender,
          heightCm,
          weightKg,
          activityLevel,
          fitnessGoal,
        },
        recalculateTargets: true,
      });
      setUser(res.data.data.user);
      qc.invalidateQueries({ queryKey: ['daily-nutrition'] });
      addToast({
        title: 'Biometrics Recalibrated',
        description: `New target: ${res.data.data.user.dailyTargets.calories} kcal/day.`,
        variant: 'lime',
      });
    } catch (err) {
      addToast({
        title: 'Profile Update Failed',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <p className="text-xs font-mono uppercase tracking-widest text-cyan-700 font-semibold">
          Mifflin-St Jeor Calibration
        </p>
        <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5 flex items-center gap-2">
          <UserCircle2 className="w-6 h-6 text-lime-600" />
          Biometric Profile & Targets
        </h1>
      </div>

      <GlassCard elevated className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-600 font-medium mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
              />
            </div>

            {user?.role === 'member' && (
              <div>
                <label className="block text-xs text-slate-600 font-medium mb-1">
                  Assigned Certified Trainer
                </label>
                <select
                  value={assignedTrainerId}
                  onChange={(e) => setAssignedTrainerId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                >
                  <option value="">Unassigned</option>
                  {trainers.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-600 mb-1">Age</label>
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
              <label className="block text-xs text-slate-600 mb-1">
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
              <label className="block text-xs text-slate-600 mb-1">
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
              <label className="block text-xs text-slate-600 mb-1">
                Weight (kg)
              </label>
              <input
                type="number"
                min={30}
                max={350}
                step={0.1}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                Activity Multiplier
              </label>
              <select
                value={activityLevel}
                onChange={(e) =>
                  setActivityLevel(e.target.value as ActivityLevel)
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
              >
                <option value="sedentary">Sedentary (1.2x)</option>
                <option value="light">Light Training (1.375x)</option>
                <option value="moderate">Moderate 3-5d (1.55x)</option>
                <option value="active">Active 5-6d (1.725x)</option>
                <option value="athlete">Athlete 2x/day (1.9x)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                Fitness Goal
              </label>
              <select
                value={fitnessGoal}
                onChange={(e) => setFitnessGoal(e.target.value as FitnessGoal)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
              >
                <option value="cut">Cut (-500 kcal)</option>
                <option value="maintain">Maintain</option>
                <option value="bulk">Bulk (+350 kcal)</option>
              </select>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-cyan-50 border border-cyan-200 space-y-1 font-mono text-xs">
            <div className="flex items-center gap-2 text-cyan-700 font-semibold">
              <Cpu className="w-4 h-4" />
              <span>Projected Recalibration Output</span>
            </div>
            <p className="text-slate-600">
              BMR: <strong className="text-slate-900">{preview.bmr} kcal</strong>{' '}
              · TDEE:{' '}
              <strong className="text-slate-900">{preview.tdee} kcal</strong>
            </p>
            <p className="text-lime-700 font-bold">
              New Daily Targets: {preview.dailyTargets.calories} kcal · P:{' '}
              {preview.dailyTargets.protein}g · C: {preview.dailyTargets.carbs}g ·
              F: {preview.dailyTargets.fat}g
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#A3E635] text-slate-950 font-bold text-sm hover:brightness-95 disabled:opacity-50 transition shadow-neon-lime"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Recalibrating...' : 'Save & Recalculate Targets'}
          </button>
        </form>
      </GlassCard>
    </div>
  );
}
