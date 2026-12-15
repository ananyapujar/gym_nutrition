import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Archive,
  BarChart3,
  CheckCircle2,
  ClipboardEdit,
  ClipboardPlus,
  Download,
  MessageSquare,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useDebounce } from '../hooks/useDebounce';
import {
  useAnalytics,
  useDailyNutrition,
  useDietPlans,
  useFoods,
  useTrainerMembers,
} from '../hooks/useNutrition';
import { LiveChatPanel } from '../components/chat/LiveChatPanel';
import { api, getApiErrorMessage } from '../lib/api';
import {
  calculateAtwaterCalories,
  calculateMifflinStJeorTargets,
  calculateTargetsFromPlanSplit,
  calculateWaterTargetMl,
} from '../lib/nutrition';
import { useAppStore } from '../store/useAppStore';
import type {
  ActivityLevel,
  DietPlan,
  FitnessGoal,
  MealCategory,
  TrainerMemberMonitor,
} from '../types';
import { GlassCard } from '../components/ui/GlassCard';
import { Skeleton } from '../components/ui/Skeleton';

type RosterFilter = 'all' | 'cut' | 'maintain' | 'bulk' | 'attention';

export function TrainerHubPage() {
  const user = useAppStore((s) => s.user);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);
  const unreadByPartner = useAppStore((s) => s.unreadByPartner);
  const addToast = useAppStore((s) => s.addToast);
  const qc = useQueryClient();

  const isTrainer = user?.role === 'trainer' || user?.role === 'admin';
  const { data: members, isLoading } = useTrainerMembers(Boolean(isTrainer));

  // Search & Filter state
  const [rosterSearch, setRosterSearch] = useState('');
  const debouncedSearch = useDebounce(rosterSearch, 300);
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [analyticsDays, setAnalyticsDays] = useState<7 | 30>(7);

  // Determine member status helper
  const getMemberStatus = (m: TrainerMemberMonitor) => {
    const cal = m.todayTelemetry.totalCalories;
    const target = m.dailyTargets.calories;
    if (cal === 0) {
      return {
        label: 'No Logs Today',
        needsAttention: true,
        badge: 'bg-amber-50 border-amber-200 text-amber-700',
      };
    }
    if (cal > target * 1.1) {
      return {
        label: 'Surplus Alert',
        needsAttention: m.biometrics.fitnessGoal === 'cut',
        badge: 'bg-rose-50 border-rose-200 text-rose-600',
      };
    }
    if (m.todayTelemetry.adherenceScore < 65) {
      return {
        label: 'Low Adherence',
        needsAttention: true,
        badge: 'bg-amber-50 border-amber-200 text-amber-700',
      };
    }
    return {
      label: 'On Track',
      needsAttention: false,
      badge: 'bg-lime-100 border-lime-300 text-lime-800',
    };
  };

  const filteredMembers = useMemo(() => {
    const list = members ?? [];
    return list.filter((m) => {
      const q = debouncedSearch.trim().toLowerCase();
      if (
        q &&
        !m.name.toLowerCase().includes(q) &&
        !m.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (rosterFilter === 'attention') {
        return getMemberStatus(m).needsAttention;
      }
      if (rosterFilter !== 'all' && m.biometrics.fitnessGoal !== rosterFilter) {
        return false;
      }
      return true;
    });
  }, [members, debouncedSearch, rosterFilter]);

  const activeMemberId =
    selectedMemberId && filteredMembers.some((m) => m._id === selectedMemberId)
      ? selectedMemberId
      : filteredMembers[0]?._id || members?.[0]?._id || '';

  const selectedMember = (members ?? []).find((m) => m._id === activeMemberId);

  const { data: memberDaily } = useDailyNutrition(
    selectedDate,
    activeMemberId || undefined,
  );
  const { data: memberPlans } = useDietPlans(activeMemberId || undefined);
  const { data: memberAnalytics } = useAnalytics(
    analyticsDays,
    activeMemberId || undefined,
  );
  const { data: foodsData } = useFoods({});

  // Add/Assign Client modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignEmail, setAssignEmail] = useState('');
  const { data: unassignedMembers } = useQuery({
    queryKey: ['unassigned-members'],
    enabled: showAssignModal && Boolean(isTrainer),
    queryFn: async () => {
      const { data } = await api.get<{
        success: boolean;
        data: Array<{
          _id: string;
          name: string;
          email: string;
          biometrics: { fitnessGoal: FitnessGoal; weightKg: number };
        }>;
      }>('/users/members/unassigned');
      return data.data;
    },
  });

  const assignMember = useMutation({
    mutationFn: async (payload: { memberId?: string; email?: string }) => {
      const { data } = await api.post('/users/members/assign', payload);
      return data.data as { _id: string; name: string };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['trainer-members'] });
      qc.invalidateQueries({ queryKey: ['unassigned-members'] });
      setSelectedMemberId(res._id);
      setAssignEmail('');
      setShowAssignModal(false);
      addToast({
        title: 'Athlete Added to Roster',
        description: `${res.name} is now linked to your coaching console.`,
        variant: 'lime',
      });
    },
    onError: (err) => {
      addToast({
        title: 'Assignment Failed',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
  });

  // Quick Biometric / Target Check-In Modal
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [checkInWeight, setCheckInWeight] = useState(75);
  const [checkInGoal, setCheckInGoal] = useState<FitnessGoal>('cut');
  const [checkInActivity, setCheckInActivity] =
    useState<ActivityLevel>('active');

  const openCheckInModal = () => {
    if (!selectedMember) return;
    setCheckInWeight(selectedMember.biometrics.weightKg);
    setCheckInGoal(selectedMember.biometrics.fitnessGoal);
    setCheckInActivity(selectedMember.biometrics.activityLevel);
    setShowCheckInModal(true);
  };

  const updateMemberBiometrics = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch(
        `/users/members/${activeMemberId}/targets`,
        {
          weightKg: checkInWeight,
          fitnessGoal: checkInGoal,
          activityLevel: checkInActivity,
          recalculateTargets: true,
        },
      );
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trainer-members'] });
      qc.invalidateQueries({ queryKey: ['daily-nutrition'] });
      setShowCheckInModal(false);
      addToast({
        title: 'Check-In & Targets Updated',
        description: `Recalibrated ${selectedMember?.name}'s targets live.`,
        variant: 'cyan',
      });
    },
    onError: (err) => {
      addToast({
        title: 'Check-In Update Failed',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
  });

  // Plan builder modal (create or edit)
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planTitle, setPlanTitle] = useState('Precision Performance Protocol');
  const [goalType, setGoalType] = useState<FitnessGoal>('cut');
  const [targetCalories, setTargetCalories] = useState(2100);
  const [proteinPct, setProteinPct] = useState(35);
  const [carbsPct, setCarbsPct] = useState(40);
  const [fatPct, setFatPct] = useState(25);
  const [notes, setNotes] = useState('');
  const [slotSelections, setSlotSelections] = useState<
    Array<{ mealType: MealCategory; foodId: string; quantity: number }>
  >([]);

  const splitSum = proteinPct + carbsPct + fatPct;
  const foods = foodsData?.items ?? [];
  const foodMap = new Map(foods.map((f) => [f._id, f]));

  const builderTotals = slotSelections.reduce(
    (acc, sel) => {
      const f = foodMap.get(sel.foodId);
      if (!f || sel.quantity <= 0) return acc;
      acc.p += f.nutritionPerServing.protein * sel.quantity;
      acc.c += f.nutritionPerServing.carbs * sel.quantity;
      acc.f += f.nutritionPerServing.fat * sel.quantity;
      return acc;
    },
    { p: 0, c: 0, f: 0 },
  );
  const builderScheduledCal = calculateAtwaterCalories(
    builderTotals.p,
    builderTotals.c,
    builderTotals.f,
  );
  const planGramTargets = calculateTargetsFromPlanSplit(targetCalories, {
    proteinPct,
    carbsPct,
    fatPct,
  });

  const savePlan = useMutation({
    mutationFn: async () => {
      const grouped: Record<
        MealCategory,
        Array<{ foodId: string; quantity: number }>
      > = {
        Breakfast: [],
        Lunch: [],
        Dinner: [],
        Snack: [],
      };
      for (const s of slotSelections) {
        if (s.foodId && s.quantity > 0) {
          grouped[s.mealType].push({ foodId: s.foodId, quantity: s.quantity });
        }
      }

      const scheduledMeals = (
        Object.entries(grouped) as Array<
          [MealCategory, Array<{ foodId: string; quantity: number }>]
        >
      )
        .filter(([, arr]) => arr.length > 0)
        .map(([mealType, recommendedFoods]) => ({
          mealType,
          recommendedFoods,
        }));

      const payload = {
        title: planTitle,
        memberId: activeMemberId,
        goalType,
        targetCalories,
        macroSplit: { proteinPct, carbsPct, fatPct },
        scheduledMeals,
        status: 'active' as const,
        notes,
      };

      if (editingPlanId) {
        const { data } = await api.patch(
          `/diet-plans/${editingPlanId}`,
          payload,
        );
        return data.data;
      }
      const { data } = await api.post('/diet-plans', payload);
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['diet-plans'] });
      qc.invalidateQueries({ queryKey: ['trainer-members'] });
      qc.invalidateQueries({ queryKey: ['daily-nutrition'] });
      setShowBuilder(false);
      addToast({
        title: editingPlanId
          ? 'Diet Protocol Updated & Synced'
          : 'Diet Protocol Published',
        description: `Synced daily targets (${targetCalories} kcal) live to ${selectedMember?.name}.`,
        variant: 'lime',
      });
    },
    onError: (err) => {
      addToast({
        title: 'Failed to save plan',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
  });

  const togglePlanStatus = useMutation({
    mutationFn: async (payload: {
      planId: string;
      status: 'active' | 'archived';
    }) => {
      const { data } = await api.patch(`/diet-plans/${payload.planId}`, {
        status: payload.status,
      });
      return data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['diet-plans'] });
      qc.invalidateQueries({ queryKey: ['trainer-members'] });
      qc.invalidateQueries({ queryKey: ['daily-nutrition'] });
      addToast({
        title: 'Plan Status Updated',
        variant: 'cyan',
      });
    },
    onError: (err) => {
      addToast({
        title: 'Status update failed',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
  });

  if (!isTrainer) {
    return (
      <GlassCard className="p-8 text-center">
        <p className="text-sm text-slate-600">
          Trainer Dashboard is restricted to certified trainers.
        </p>
      </GlassCard>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  const allMembers = members ?? [];
  const onlineCount = allMembers.filter((m) =>
    onlineUserIds[m._id] !== undefined ? onlineUserIds[m._id] : m.online,
  ).length;
  const avgTodayAdherence = allMembers.length
    ? Math.round(
        allMembers.reduce((acc, m) => acc + m.todayTelemetry.adherenceScore, 0) /
          allMembers.length,
      )
    : 0;
  const avg7dAdherence = allMembers.length
    ? Math.round(
        allMembers.reduce((acc, m) => acc + (m.weeklyAvgAdherence ?? 0), 0) /
          allMembers.length,
      )
    : 0;
  const attentionCount = allMembers.filter(
    (m) => getMemberStatus(m).needsAttention,
  ).length;

  const activeMemberPlan =
    memberPlans?.find((p) => p.status === 'active') ?? memberPlans?.[0];

  const openBuilderForNew = () => {
    setEditingPlanId(null);
    if (selectedMember) {
      setPlanTitle(`${selectedMember.name.split(' ')[0]}'s Performance Protocol`);
      setTargetCalories(selectedMember.dailyTargets.calories);
      setGoalType(selectedMember.biometrics.fitnessGoal);
      if (selectedMember.biometrics.fitnessGoal === 'cut') {
        setProteinPct(38);
        setCarbsPct(37);
        setFatPct(25);
      } else if (selectedMember.biometrics.fitnessGoal === 'bulk') {
        setProteinPct(28);
        setCarbsPct(50);
        setFatPct(22);
      } else {
        setProteinPct(30);
        setCarbsPct(45);
        setFatPct(25);
      }
    }
    setNotes('');
    if (foods.length >= 3) {
      setSlotSelections([
        {
          mealType: 'Breakfast',
          foodId:
            foods.find((f) => f.category === 'Breakfast')?._id ?? foods[0]._id,
          quantity: 1,
        },
        {
          mealType: 'Lunch',
          foodId: foods.find((f) => f.category === 'Lunch')?._id ?? foods[1]._id,
          quantity: 1,
        },
        {
          mealType: 'Dinner',
          foodId:
            foods.find((f) => f.category === 'Dinner')?._id ?? foods[2]._id,
          quantity: 1,
        },
      ]);
    }
    setShowBuilder(true);
  };

  const openBuilderForEdit = (plan: DietPlan) => {
    setEditingPlanId(plan._id);
    setPlanTitle(plan.title);
    setGoalType(plan.goalType);
    setTargetCalories(plan.targetCalories);
    setProteinPct(plan.macroSplit.proteinPct);
    setCarbsPct(plan.macroSplit.carbsPct);
    setFatPct(plan.macroSplit.fatPct);
    setNotes(plan.notes ?? '');

    const flattened: Array<{
      mealType: MealCategory;
      foodId: string;
      quantity: number;
    }> = [];
    for (const slot of plan.scheduledMeals) {
      for (const rf of slot.recommendedFoods) {
        if (rf.foodId?._id) {
          flattened.push({
            mealType: slot.mealType,
            foodId: rf.foodId._id,
            quantity: rf.quantity,
          });
        }
      }
    }
    setSlotSelections(flattened);
    setShowBuilder(true);
  };

  const handleExportMemberReport = (format: 'csv' | 'json') => {
    if (!activeMemberId) return;
    window.open(
      `/api/reports/export?days=${analyticsDays}&format=${format}&memberId=${activeMemberId}`,
      '_blank',
    );
  };

  const checkInPreview = selectedMember
    ? calculateMifflinStJeorTargets({
        ...selectedMember.biometrics,
        weightKg: checkInWeight,
        fitnessGoal: checkInGoal,
        activityLevel: checkInActivity,
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-white via-cyan-50/40 to-lime-50/40">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-cyan-700 font-semibold flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5" />
            Certified Coach Command Center
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            Trainer Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAssignModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs transition shadow-sm"
          >
            <UserPlus className="w-4 h-4 text-cyan-600" />
            Add Athlete
          </button>

          {activeMemberId && (
            <>
              {activeMemberPlan && (
                <button
                  type="button"
                  onClick={() => openBuilderForEdit(activeMemberPlan)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs transition shadow-sm"
                >
                  <ClipboardEdit className="w-4 h-4 text-purple-600" />
                  Edit Plan
                </button>
              )}
              <button
                type="button"
                onClick={openBuilderForNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-slate-950 font-bold text-xs hover:brightness-95 transition shadow-neon-lime"
              >
                <ClipboardPlus className="w-4 h-4" />
                New Plan → {selectedMember?.name?.split(' ')[0]}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Cohort KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassCard className="p-4">
          <p className="text-[10px] font-mono uppercase text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-cyan-600" />
            Assigned Roster
          </p>
          <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
            {allMembers.length}
          </p>
          <p className="text-xs font-mono text-lime-700 font-semibold mt-0.5">
            {onlineCount} online live
          </p>
        </GlassCard>

        <GlassCard className="p-4">
          <p className="text-[10px] font-mono uppercase text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-lime-600" />
            Today Cohort Adherence
          </p>
          <p className="text-2xl font-extrabold font-mono text-lime-700 mt-1">
            {avgTodayAdherence}%
          </p>
          <p className="text-xs font-mono text-slate-500 mt-0.5">
            Date: {selectedDate}
          </p>
        </GlassCard>

        <GlassCard className="p-4">
          <p className="text-[10px] font-mono uppercase text-slate-500 flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-purple-600" />
            7-Day Cohort Avg
          </p>
          <p className="text-2xl font-extrabold font-mono text-cyan-700 mt-1">
            {avg7dAdherence}%
          </p>
          <p className="text-xs font-mono text-slate-500 mt-0.5">
            Rolling weekly consistency
          </p>
        </GlassCard>

        <GlassCard className="p-4">
          <p className="text-[10px] font-mono uppercase text-slate-500 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            Needs Attention
          </p>
          <p
            className={`text-2xl font-extrabold font-mono mt-1 ${
              attentionCount > 0 ? 'text-rose-600' : 'text-lime-700'
            }`}
          >
            {attentionCount}
          </p>
          <p className="text-xs font-mono text-slate-500 mt-0.5">
            {attentionCount > 0 ? 'Unlogged / low adherence' : 'All athletes on track'}
          </p>
        </GlassCard>
      </div>

      {/* Athlete Filter & Roster Strip */}
      <GlassCard className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={rosterSearch}
              onChange={(e) => setRosterSearch(e.target.value)}
              placeholder="Search athletes by name or email..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'All Athletes' },
                { id: 'attention', label: `Needs Attention (${attentionCount})` },
                { id: 'cut', label: 'Cut' },
                { id: 'maintain', label: 'Maintain' },
                { id: 'bulk', label: 'Bulk' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRosterFilter(f.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  rosterFilter === f.id
                    ? 'bg-cyan-50 text-cyan-700 border border-cyan-300'
                    : 'bg-slate-100 text-slate-600 border border-slate-200 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredMembers.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            No athletes match the current filter. Click &ldquo;Add Athlete&rdquo; to assign members.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {filteredMembers.map((m) => {
              const isOnline =
                onlineUserIds[m._id] !== undefined
                  ? onlineUserIds[m._id]
                  : m.online;
              const selected = m._id === activeMemberId;
              const status = getMemberStatus(m);
              return (
                <button
                  key={m._id}
                  type="button"
                  onClick={() => setSelectedMemberId(m._id)}
                  className={`text-left rounded-2xl p-4 transition border bg-white/85 ${
                    selected
                      ? 'border-lime-500 shadow-neon-lime ring-1 ring-lime-400/50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          isOnline
                            ? 'bg-lime-500 animate-pulse'
                            : 'bg-slate-400'
                        }`}
                      />
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {m.name}
                      </span>
                      {(unreadByPartner[m._id] ?? 0) > 0 && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-purple-600 text-white font-bold shrink-0">
                          {unreadByPartner[m._id]} new
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border font-semibold shrink-0 ${status.badge}`}
                    >
                      {status.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 truncate">
                    {m.activePlanTitle ?? 'No active plan'} ·{' '}
                    <span className="uppercase font-mono text-cyan-700">
                      {m.biometrics.fitnessGoal}
                    </span>
                  </p>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-700">
                      {m.todayTelemetry.totalCalories} /{' '}
                      {m.dailyTargets.calories} kcal
                    </span>
                    <span className="text-lime-700 font-bold">
                      {m.todayTelemetry.adherenceScore}% · {m.weeklyAvgAdherence ?? 0}% 7d
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* Selected Member Deep-Dive Console */}
      {selectedMember && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Daily Telemetry + Meal Logs + Weight Check-In */}
            <GlassCard elevated className="lg:col-span-7 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-lime-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    {selectedMember.name} — Live Telemetry ({selectedDate})
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-500">
                    {selectedMember.biometrics.weightKg}kg · BMR{' '}
                    {selectedMember.bmr ?? '—'} · TDEE{' '}
                    {selectedMember.tdee ?? '—'}
                  </span>
                  <button
                    type="button"
                    onClick={openCheckInModal}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-700 text-[11px] font-semibold transition"
                  >
                    <Scale className="w-3 h-3" />
                    Check-In
                  </button>
                </div>
              </div>

              {memberDaily ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-[10px] text-slate-500">CALORIES</p>
                      <p className="text-base font-bold text-slate-900 mt-0.5">
                        {memberDaily.record.totalCalories}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        / {memberDaily.targets.calories} kcal
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-cyan-50/70 border border-cyan-200">
                      <p className="text-[10px] text-cyan-700 font-semibold">
                        PROTEIN (
                        {(
                          memberDaily.record.totalProtein /
                          Math.max(1, selectedMember.biometrics.weightKg)
                        ).toFixed(1)}
                        g/kg)
                      </p>
                      <p className="text-base font-bold text-slate-900 mt-0.5">
                        {memberDaily.record.totalProtein}g
                      </p>
                      <p className="text-[10px] text-slate-500">
                        / {memberDaily.targets.protein}g
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-purple-50/70 border border-purple-200">
                      <p className="text-[10px] text-purple-700 font-semibold">
                        CARBS / FAT
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">
                        {memberDaily.record.totalCarbs}g /{' '}
                        {memberDaily.record.totalFat}g
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Target {memberDaily.targets.carbs}g /{' '}
                        {memberDaily.targets.fat}g
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-lime-50/80 border border-lime-200">
                      <p className="text-[10px] text-lime-700 font-semibold">
                        ADHERENCE
                      </p>
                      <p className="text-base font-bold text-lime-700 mt-0.5">
                        {memberDaily.record.adherenceScore}%
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Water {memberDaily.record.waterIntakeMl}/
                        {calculateWaterTargetMl(
                          selectedMember.biometrics.weightKg,
                          selectedMember.biometrics.activityLevel,
                        )}
                        ml
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {memberDaily.logs.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">
                        No meal logs recorded on {selectedDate}.
                      </p>
                    ) : (
                      memberDaily.logs.map((log) => (
                        <div
                          key={log._id}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                        >
                          <div>
                            <span className="text-[10px] font-mono text-cyan-700 font-semibold mr-2">
                              {log.mealType}
                            </span>
                            <span className="text-slate-900 font-medium">
                              {log.foodId?.name ?? log.mealId?.name ?? 'Meal'}
                            </span>
                          </div>
                          <span className="font-mono text-slate-600">
                            {log.loggedNutrition.calories} kcal (P:
                            {log.loggedNutrition.protein}g)
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <Skeleton className="h-44" />
              )}
            </GlassCard>

            {/* Right: Plan History + Live Coach Feedback */}
            <GlassCard
              elevated
              className="lg:col-span-5 p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-purple-600" />
                    Protocol & Live Feedback
                  </h3>
                  {activeMemberPlan && (
                    <span className="text-[11px] font-mono font-bold text-lime-700">
                      {activeMemberPlan.targetCalories} kcal
                    </span>
                  )}
                </div>

                {(memberPlans ?? []).length > 0 && (
                  <div className="space-y-1.5 max-h-24 overflow-y-auto">
                    {(memberPlans ?? []).map((p) => (
                      <div
                        key={p._id}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200"
                      >
                        <div className="min-w-0 truncate">
                          <span
                            className={`text-[10px] font-mono uppercase mr-1.5 px-1.5 py-0.5 rounded ${
                              p.status === 'active'
                                ? 'bg-lime-100 text-lime-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {p.status}
                          </span>
                          <span className="font-medium text-slate-800">
                            {p.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            togglePlanStatus.mutate({
                              planId: p._id,
                              status:
                                p.status === 'active' ? 'archived' : 'active',
                            })
                          }
                          className="text-[11px] text-cyan-700 hover:underline shrink-0 ml-2 inline-flex items-center gap-1"
                          title={
                            p.status === 'active'
                              ? 'Archive plan'
                              : 'Activate plan'
                          }
                        >
                          {p.status === 'active' ? (
                            <>
                              <Archive className="w-3 h-3" /> Archive
                            </>
                          ) : (
                            <>
                              <RotateCcw className="w-3 h-3" /> Activate
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <LiveChatPanel
                partnerId={selectedMember._id}
                partnerName={selectedMember.name}
                partnerOnline={
                  onlineUserIds[selectedMember._id] !== undefined
                    ? onlineUserIds[selectedMember._id]
                    : selectedMember.online
                }
                heightClass="h-56"
              />
            </GlassCard>
          </div>

          {/* Athlete Multi-Day Analytics & Report Export */}
          <GlassCard elevated className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {selectedMember.name} — {analyticsDays}-Day Adherence & Calorie Trend
                </h2>
                {memberAnalytics && (
                  <p className="text-xs font-mono text-slate-500 mt-0.5">
                    Avg {memberAnalytics.summary.avgCalories} kcal · Streak{' '}
                    {memberAnalytics.summary.currentStreakDays}d · Macro Split{' '}
                    {memberAnalytics.summary.macroPercentages.proteinPct}%P /{' '}
                    {memberAnalytics.summary.macroPercentages.carbsPct}%C /{' '}
                    {memberAnalytics.summary.macroPercentages.fatPct}%F
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex p-1 rounded-xl bg-slate-100 border border-slate-200">
                  {([7, 30] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setAnalyticsDays(d)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition ${
                        analyticsDays === d
                          ? 'bg-[#A3E635] text-slate-950'
                          : 'text-slate-600'
                      }`}
                    >
                      {d}D
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleExportMemberReport('csv')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-700"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-600" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportMemberReport('json')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-700"
                >
                  <Download className="w-3.5 h-3.5 text-purple-600" />
                  JSON
                </button>
              </div>
            </div>

            {memberAnalytics ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={memberAnalytics.series}>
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
                      }}
                    />
                    <Bar
                      dataKey="actualCalories"
                      name="Actual kcal"
                      fill="#84CC16"
                      radius={[5, 5, 0, 0]}
                    />
                    <Line
                      type="monotone"
                      dataKey="targetCalories"
                      name="Target kcal"
                      stroke="#0891B2"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Skeleton className="h-64" />
            )}
          </GlassCard>
        </>
      )}

      {/* Add / Assign Athlete Modal */}
      {showAssignModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAssignModal(false)}
        >
          <GlassCard
            elevated
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Add Athlete to Roster
              </h2>
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (assignEmail.trim()) {
                  assignMember.mutate({ email: assignEmail.trim() });
                }
              }}
              className="space-y-2"
            >
              <label className="block text-xs text-slate-600">
                Assign by Member Email
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={assignEmail}
                  onChange={(e) => setAssignEmail(e.target.value)}
                  placeholder="athlete@aetherfuel.io"
                  className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                />
                <button
                  type="submit"
                  disabled={assignMember.isPending}
                  className="px-4 py-2 rounded-xl bg-[#A3E635] text-slate-950 font-bold text-xs"
                >
                  Assign
                </button>
              </div>
            </form>

            {unassignedMembers && unassignedMembers.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-600">
                  Unassigned Gym Members
                </p>
                <div className="max-h-48 overflow-y-auto space-y-1.5">
                  {unassignedMembers.map((um) => (
                    <div
                      key={um._id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{um.name}</p>
                        <p className="text-slate-500">
                          {um.email} · {um.biometrics.weightKg}kg (
                          {um.biometrics.fitnessGoal})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => assignMember.mutate({ memberId: um._id })}
                        className="px-2.5 py-1 rounded-lg bg-cyan-600 text-white font-semibold"
                      >
                        Claim
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* Quick Biometric Check-In Modal */}
      {showCheckInModal && selectedMember && checkInPreview && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCheckInModal(false)}
        >
          <GlassCard
            elevated
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Biometric Check-In → {selectedMember.name}
              </h2>
              <button
                type="button"
                onClick={() => setShowCheckInModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Updated Weight (kg)
                </label>
                <input
                  type="number"
                  step={0.1}
                  min={30}
                  max={350}
                  value={checkInWeight}
                  onChange={(e) => setCheckInWeight(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Training Phase / Goal
                </label>
                <select
                  value={checkInGoal}
                  onChange={(e) =>
                    setCheckInGoal(e.target.value as FitnessGoal)
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                >
                  <option value="cut">Cut (-20% deficit)</option>
                  <option value="maintain">Maintain (TDEE)</option>
                  <option value="bulk">Lean Bulk (+12% surplus)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Activity Level
                </label>
                <select
                  value={checkInActivity}
                  onChange={(e) =>
                    setCheckInActivity(e.target.value as ActivityLevel)
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                >
                  <option value="sedentary">Sedentary (1.2x)</option>
                  <option value="light">Light (1.375x)</option>
                  <option value="moderate">Moderate (1.55x)</option>
                  <option value="active">Active (1.725x)</option>
                  <option value="athlete">Athlete (1.9x)</option>
                </select>
              </div>

              <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200 text-xs font-mono space-y-1">
                <p className="text-slate-600">
                  Recalculated BMR {checkInPreview.bmr} · TDEE{' '}
                  {checkInPreview.tdee}
                </p>
                <p className="text-lime-700 font-bold">
                  New Targets: {checkInPreview.dailyTargets.calories} kcal (P:
                  {checkInPreview.dailyTargets.protein}g · C:
                  {checkInPreview.dailyTargets.carbs}g · F:
                  {checkInPreview.dailyTargets.fat}g)
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={updateMemberBiometrics.isPending}
              onClick={() => updateMemberBiometrics.mutate()}
              className="w-full py-2.5 rounded-xl bg-[#A3E635] text-slate-950 font-bold text-sm hover:brightness-95 transition shadow-neon-lime"
            >
              {updateMemberBiometrics.isPending
                ? 'Syncing...'
                : 'Save Check-In & Push Targets'}
            </button>
          </GlassCard>
        </div>
      )}

      {/* Diet Plan Builder Modal */}
      {showBuilder && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowBuilder(false)}
        >
          <GlassCard
            elevated
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingPlanId ? 'Edit Diet Protocol' : 'Assign Diet Protocol'}{' '}
                → {selectedMember?.name}
              </h2>
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedMember && (
              <div className="text-[11px] font-mono px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 flex flex-wrap justify-between gap-2">
                <span>
                  Athlete: {selectedMember.biometrics.weightKg}kg · BMR{' '}
                  {selectedMember.bmr} · TDEE {selectedMember.tdee}
                </span>
                <span className="text-cyan-700 font-semibold">
                  Target Macros: P {planGramTargets.protein}g · C{' '}
                  {planGramTargets.carbs}g · F {planGramTargets.fat}g
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-600 mb-1">
                  Protocol Title
                </label>
                <input
                  type="text"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Target kcal
                </label>
                <input
                  type="number"
                  min={800}
                  max={8000}
                  value={targetCalories}
                  onChange={(e) => setTargetCalories(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Goal
                </label>
                <select
                  value={goalType}
                  onChange={(e) => setGoalType(e.target.value as FitnessGoal)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-sm text-slate-900"
                >
                  <option value="cut">Cut</option>
                  <option value="maintain">Maintain</option>
                  <option value="bulk">Bulk</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-cyan-700 font-semibold mb-1">
                  Protein %
                </label>
                <input
                  type="number"
                  value={proteinPct}
                  onChange={(e) => setProteinPct(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-purple-700 font-semibold mb-1">
                  Carbs %
                </label>
                <input
                  type="number"
                  value={carbsPct}
                  onChange={(e) => setCarbsPct(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-amber-600 font-semibold mb-1">
                  Fat %
                </label>
                <input
                  type="number"
                  value={fatPct}
                  onChange={(e) => setFatPct(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-sm font-mono text-slate-900"
                />
              </div>
            </div>

            <div
              className={`text-xs font-mono px-3 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                splitSum === 100
                  ? 'bg-lime-50 border-lime-300 text-lime-800'
                  : 'bg-rose-50 border-rose-300 text-rose-600'
              }`}
            >
              <span>Macro Split Sum: {splitSum}% (must equal 100%)</span>
              <span>
                Scheduled Foods: {builderScheduledCal} kcal (P:
                {Math.round(builderTotals.p)}g C:{Math.round(builderTotals.c)}g
                F:{Math.round(builderTotals.f)}g)
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Scheduled Foods
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSlotSelections((prev) => [
                      ...prev,
                      {
                        mealType: 'Snack',
                        foodId: foods[0]?._id ?? '',
                        quantity: 1,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-cyan-700 font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Slot Item
                </button>
              </div>
              {slotSelections.map((sel, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={sel.mealType}
                    onChange={(e) =>
                      setSlotSelections((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, mealType: e.target.value as MealCategory }
                            : row,
                        ),
                      )
                    }
                    className="col-span-3 px-2 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
                  >
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Dinner">Dinner</option>
                    <option value="Snack">Snack</option>
                  </select>
                  <select
                    value={sel.foodId}
                    onChange={(e) =>
                      setSlotSelections((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, foodId: e.target.value } : row,
                        ),
                      )
                    }
                    className="col-span-6 px-2 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
                  >
                    <option value="">Select Food...</option>
                    {foods.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.name} ({f.nutritionPerServing.calories} kcal)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0.25}
                    step={0.25}
                    value={sel.quantity}
                    onChange={(e) =>
                      setSlotSelections((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, quantity: Number(e.target.value) }
                            : row,
                        ),
                      )
                    }
                    className="col-span-2 px-2 py-2 rounded-xl bg-white border border-slate-300 text-xs font-mono text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSlotSelections((prev) =>
                        prev.filter((_, i) => i !== idx),
                      )
                    }
                    className="col-span-1 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 flex justify-center"
                    title="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs text-slate-600 mb-1">
                Coach Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hydration, peri-workout timing, and progressive overload cues..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900"
              />
            </div>

            <button
              type="button"
              disabled={splitSum !== 100 || savePlan.isPending}
              onClick={() => savePlan.mutate()}
              className="w-full py-2.5 rounded-xl bg-[#A3E635] text-slate-950 font-bold text-sm hover:brightness-95 disabled:opacity-40 transition shadow-neon-lime"
            >
              {savePlan.isPending
                ? 'Syncing...'
                : editingPlanId
                  ? 'Save Changes & Sync Member Targets'
                  : 'Publish & Sync Member Targets Live'}
            </button>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
