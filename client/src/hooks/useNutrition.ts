import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiErrorMessage } from '../lib/api';
import {
  calculateAtwaterCalories,
  calculateMacroPercentages,
} from '../lib/nutrition';
import { useAppStore } from '../store/useAppStore';
import type {
  AnalyticsReport,
  ChatMessage,
  CompositeMeal,
  DailyTelemetrySummary,
  DietPlan,
  FoodItem,
  MealCategory,
  MealLogEntry,
  TrainerMemberMonitor,
} from '../types';

export function useDailyNutrition(date: string, memberId?: string) {
  return useQuery({
    queryKey: ['daily-nutrition', date, memberId ?? 'self'],
    queryFn: async () => {
      const { data } = await api.get<{
        success: boolean;
        data: DailyTelemetrySummary;
      }>('/meal-logs/daily', {
        params: { date, ...(memberId ? { memberId } : {}) },
      });
      return data.data;
    },
  });
}

export function useFoods(params: {
  search?: string;
  category?: string;
  tag?: string;
  macroDensity?: string;
}) {
  return useQuery({
    queryKey: ['foods', params],
    queryFn: async () => {
      const { data } = await api.get<{
        success: boolean;
        data: { items: FoodItem[]; total: number };
      }>('/foods', { params });
      return data.data;
    },
  });
}

export function useMeals() {
  return useQuery({
    queryKey: ['meals'],
    queryFn: async () => {
      const { data } = await api.get<{
        success: boolean;
        data: CompositeMeal[];
      }>('/meals');
      return data.data;
    },
  });
}

export function useCreateFood() {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);
  return useMutation({
    mutationFn: async (payload: {
      name: string;
      brand: string;
      category: MealCategory;
      servingSizeGrams: number;
      nutritionPerServing: {
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        fiber: number;
      };
      healthScore: number;
      tags: string[];
    }) => {
      const { data } = await api.post<{ success: boolean; data: FoodItem }>(
        '/foods',
        payload,
      );
      return data.data;
    },
    onSuccess: (food) => {
      qc.invalidateQueries({ queryKey: ['foods'] });
      addToast({
        title: 'Food Created',
        description: `${food.name} added to Eat To Train registry.`,
        variant: 'lime',
      });
    },
    onError: (err) => {
      addToast({
        title: 'Failed to create food',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
  });
}

export function useCreateMealLog(date: string) {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);

  return useMutation({
    mutationFn: async (payload: {
      date: string;
      mealType: MealCategory;
      foodId?: string;
      mealId?: string;
      grams?: number;
      quantityMultiplier?: number;
      optimisticFood?: FoodItem;
      optimisticMeal?: CompositeMeal;
    }) => {
      const { optimisticFood: _f, optimisticMeal: _m, ...body } = payload;
      const { data } = await api.post<{
        success: boolean;
        data: { log: MealLogEntry; summary: DailyTelemetrySummary };
      }>('/meal-logs', body);
      return data.data;
    },
    onMutate: async (variables) => {
      const key = ['daily-nutrition', date, 'self'];
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<DailyTelemetrySummary>(key);

      if (previous && (variables.optimisticFood || variables.optimisticMeal)) {
        const mult = variables.optimisticFood
          ? variables.grams
            ? variables.grams / variables.optimisticFood.servingSizeGrams
            : variables.quantityMultiplier ?? 1
          : variables.quantityMultiplier ?? 1;

        const base = variables.optimisticFood
          ? variables.optimisticFood.nutritionPerServing
          : variables.optimisticMeal!.totalNutrition;

        const p = Math.round(base.protein * mult * 10) / 10;
        const c = Math.round(base.carbs * mult * 10) / 10;
        const f = Math.round(base.fat * mult * 10) / 10;
        const cal = calculateAtwaterCalories(p, c, f);

        const nextTotalP = Math.round((previous.record.totalProtein + p) * 10) / 10;
        const nextTotalC = Math.round((previous.record.totalCarbs + c) * 10) / 10;
        const nextTotalF = Math.round((previous.record.totalFat + f) * 10) / 10;
        const nextTotalCal = previous.record.totalCalories + cal;

        const optimisticEntry: MealLogEntry = {
          _id: `optimistic-${Date.now()}`,
          userId: previous.userId,
          date: variables.date,
          mealType: variables.mealType,
          foodId: variables.optimisticFood ?? null,
          mealId: variables.optimisticMeal ?? null,
          quantityMultiplier: mult,
          loggedNutrition: { calories: cal, protein: p, carbs: c, fat: f },
          loggedAt: new Date().toISOString(),
        };

        qc.setQueryData<DailyTelemetrySummary>(key, {
          ...previous,
          record: {
            ...previous.record,
            totalCalories: nextTotalCal,
            totalProtein: nextTotalP,
            totalCarbs: nextTotalC,
            totalFat: nextTotalF,
          },
          macroPercentages: calculateMacroPercentages(
            nextTotalP,
            nextTotalC,
            nextTotalF,
          ),
          remainingCalories: previous.targets.calories - nextTotalCal,
          isSurplus: nextTotalCal > previous.targets.calories,
          logs: [...previous.logs, optimisticEntry],
        });
      }

      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        qc.setQueryData(['daily-nutrition', date, 'self'], context.previous);
      }
      addToast({
        title: 'Log Failed — Rolled Back',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
    onSuccess: (res) => {
      qc.setQueryData(['daily-nutrition', date, 'self'], res.summary);
      qc.invalidateQueries({ queryKey: ['analytics'] });
      addToast({
        title: 'Biometric Telemetry Updated',
        description: `+${res.log.loggedNutrition.calories} kcal synced to daily feed.`,
        variant: 'lime',
      });
    },
  });
}

export function useUpdateMealLog(date: string) {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);

  return useMutation({
    mutationFn: async (payload: {
      id: string;
      quantityMultiplier?: number;
      grams?: number;
    }) => {
      const { id, ...body } = payload;
      const { data } = await api.patch<{
        success: boolean;
        data: { summary: DailyTelemetrySummary };
      }>(`/meal-logs/${id}`, body);
      return data.data;
    },
    onError: (err) => {
      qc.invalidateQueries({ queryKey: ['daily-nutrition', date, 'self'] });
      addToast({
        title: 'Update Failed',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
    onSuccess: (res) => {
      qc.setQueryData(['daily-nutrition', date, 'self'], res.summary);
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useDeleteMealLog(date: string) {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);

  return useMutation({
    mutationFn: async (logId: string) => {
      const { data } = await api.delete<{
        success: boolean;
        data: { summary: DailyTelemetrySummary };
      }>(`/meal-logs/${logId}`);
      return data.data;
    },
    onMutate: async (logId) => {
      const key = ['daily-nutrition', date, 'self'];
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<DailyTelemetrySummary>(key);

      if (previous) {
        const target = previous.logs.find((l) => l._id === logId);
        if (target) {
          const nextP = Math.max(
            0,
            Math.round((previous.record.totalProtein - target.loggedNutrition.protein) * 10) / 10,
          );
          const nextC = Math.max(
            0,
            Math.round((previous.record.totalCarbs - target.loggedNutrition.carbs) * 10) / 10,
          );
          const nextF = Math.max(
            0,
            Math.round((previous.record.totalFat - target.loggedNutrition.fat) * 10) / 10,
          );
          const nextCal = Math.max(
            0,
            previous.record.totalCalories - target.loggedNutrition.calories,
          );

          qc.setQueryData<DailyTelemetrySummary>(key, {
            ...previous,
            record: {
              ...previous.record,
              totalCalories: nextCal,
              totalProtein: nextP,
              totalCarbs: nextC,
              totalFat: nextF,
            },
            macroPercentages: calculateMacroPercentages(nextP, nextC, nextF),
            remainingCalories: previous.targets.calories - nextCal,
            isSurplus: nextCal > previous.targets.calories,
            logs: previous.logs.filter((l) => l._id !== logId),
          });
        }
      }

      return { previous };
    },
    onError: (err, _id, context) => {
      if (context?.previous) {
        qc.setQueryData(['daily-nutrition', date, 'self'], context.previous);
      }
      addToast({
        title: 'Delete Failed — Rolled Back',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
    onSuccess: (res) => {
      qc.setQueryData(['daily-nutrition', date, 'self'], res.summary);
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useUpdateWaterIntake(date: string) {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);

  return useMutation({
    mutationFn: async (waterIntakeMl: number) => {
      const { data } = await api.patch('/meal-logs/water', {
        date,
        waterIntakeMl,
      });
      return data.data;
    },
    onMutate: async (waterIntakeMl) => {
      const key = ['daily-nutrition', date, 'self'];
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<DailyTelemetrySummary>(key);
      if (previous) {
        qc.setQueryData<DailyTelemetrySummary>(key, {
          ...previous,
          record: {
            ...previous.record,
            waterIntakeMl,
          },
        });
      }
      return { previous };
    },
    onError: (err, _ml, context) => {
      if (context?.previous) {
        qc.setQueryData(['daily-nutrition', date, 'self'], context.previous);
      }
      addToast({
        title: 'Hydration update failed',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['daily-nutrition', date, 'self'] });
    },
  });
}

export function useLogPlanMeal(date: string) {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);

  return useMutation({
    mutationFn: async (payload: {
      dietPlanId: string;
      mealType: MealCategory;
      date: string;
    }) => {
      const { data } = await api.post<{
        success: boolean;
        data: { insertedCount: number; summary: DailyTelemetrySummary };
      }>('/meal-logs/plan-meal', payload);
      return data.data;
    },
    onSuccess: (res, vars) => {
      qc.setQueryData(['daily-nutrition', date, 'self'], res.summary);
      qc.invalidateQueries({ queryKey: ['analytics'] });
      addToast({
        title: `${vars.mealType} Plan Logged`,
        description: `Added ${res.insertedCount} scheduled protocol items.`,
        variant: 'lime',
      });
    },
    onError: (err) => {
      addToast({
        title: 'Plan Meal Log Failed',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
  });
}

export function useDietPlans(memberId?: string) {
  return useQuery({
    queryKey: ['diet-plans', memberId ?? 'self'],
    queryFn: async () => {
      const { data } = await api.get<{
        success: boolean;
        data: DietPlan[];
      }>('/diet-plans', {
        params: memberId ? { memberId } : undefined,
      });
      return data.data;
    },
  });
}

export function useAddPlanFeedback() {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);
  const user = useAppStore((s) => s.user);

  return useMutation({
    mutationFn: async (payload: { planId: string; message: string }) => {
      const { data } = await api.post(
        `/diet-plans/${payload.planId}/feedback`,
        { message: payload.message },
      );
      return data.data;
    },
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ['diet-plans'] });
      const previous = qc.getQueriesData<DietPlan[]>({
        queryKey: ['diet-plans'],
      });

      if (user) {
        const tempMsg = {
          _id: `optimistic-${Date.now()}`,
          senderId: user._id,
          senderName: user.name,
          senderRole: user.role,
          message: vars.message,
          createdAt: new Date().toISOString(),
        };
        qc.setQueriesData<DietPlan[]>({ queryKey: ['diet-plans'] }, (old) =>
          old?.map((p) =>
            p._id === vars.planId
              ? {
                  ...p,
                  feedbackMessages: [...(p.feedbackMessages ?? []), tempMsg],
                }
              : p,
          ),
        );
      }

      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        for (const [key, data] of context.previous) {
          qc.setQueryData(key, data);
        }
      }
      addToast({
        title: 'Message failed',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
    onSuccess: (saved, vars) => {
      qc.setQueriesData<DietPlan[]>({ queryKey: ['diet-plans'] }, (old) =>
        old?.map((p) => {
          if (p._id !== vars.planId) return p;
          const current = p.feedbackMessages ?? [];
          const exists = current.some((m) => m._id === saved._id);
          if (exists) return p;
          const withoutTemp = current.filter(
            (m) =>
              !(
                m._id?.startsWith('optimistic-') &&
                m.message === vars.message
              ),
          );
          return { ...p, feedbackMessages: [...withoutTemp, saved] };
        }),
      );
    },
  });
}

export function useClearPlanFeedback() {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);

  return useMutation({
    mutationFn: async (planId: string) => {
      await api.delete(`/diet-plans/${planId}/feedback`);
      return planId;
    },
    onMutate: async (planId) => {
      await qc.cancelQueries({ queryKey: ['diet-plans'] });
      const previous = qc.getQueriesData<DietPlan[]>({
        queryKey: ['diet-plans'],
      });
      qc.setQueriesData<DietPlan[]>({ queryKey: ['diet-plans'] }, (old) =>
        old?.map((p) =>
          p._id === planId ? { ...p, feedbackMessages: [] } : p,
        ),
      );
      return { previous };
    },
    onError: (err, _planId, context) => {
      if (context?.previous) {
        for (const [key, data] of context.previous) {
          qc.setQueryData(key, data);
        }
      }
      addToast({
        title: 'Failed to clear chat',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
    onSuccess: () => {
      addToast({
        title: 'Chat Cleared',
        description: 'All messages in this thread were deleted.',
        variant: 'cyan',
      });
    },
  });
}

export function useDeletePlanFeedbackMessage() {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);

  return useMutation({
    mutationFn: async (payload: { planId: string; messageId: string }) => {
      await api.delete(
        `/diet-plans/${payload.planId}/feedback/${payload.messageId}`,
      );
      return payload;
    },
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ['diet-plans'] });
      const previous = qc.getQueriesData<DietPlan[]>({
        queryKey: ['diet-plans'],
      });
      qc.setQueriesData<DietPlan[]>({ queryKey: ['diet-plans'] }, (old) =>
        old?.map((p) =>
          p._id === vars.planId
            ? {
                ...p,
                feedbackMessages: p.feedbackMessages.filter(
                  (m) => m._id !== vars.messageId,
                ),
              }
            : p,
        ),
      );
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        for (const [key, data] of context.previous) {
          qc.setQueryData(key, data);
        }
      }
      addToast({
        title: 'Delete failed',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
  });
}

export function useTrainerMembers(enabled: boolean) {
  return useQuery({
    queryKey: ['trainer-members'],
    enabled,
    queryFn: async () => {
      const { data } = await api.get<{
        success: boolean;
        data: TrainerMemberMonitor[];
      }>('/users/members');
      return data.data;
    },
  });
}

export function useAnalytics(days: 7 | 30, memberId?: string) {
  return useQuery({
    queryKey: ['analytics', days, memberId ?? 'self'],
    queryFn: async () => {
      const { data } = await api.get<{
        success: boolean;
        data: AnalyticsReport;
      }>('/reports/analytics', {
        params: { days, ...(memberId ? { memberId } : {}) },
      });
      return data.data;
    },
  });
}

export function useChatMessages(partnerId: string) {
  return useQuery({
    queryKey: ['chat', partnerId],
    enabled: Boolean(partnerId),
    queryFn: async () => {
      const { data } = await api.get<{
        success: boolean;
        data: ChatMessage[];
      }>(`/chat/${partnerId}`);
      return data.data;
    },
  });
}

export function useSendChatMessage(partnerId: string) {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);
  const user = useAppStore((s) => s.user);

  return useMutation({
    mutationFn: async (message: string) => {
      const { data } = await api.post<{
        success: boolean;
        data: ChatMessage;
      }>(`/chat/${partnerId}`, { message });
      return data.data;
    },
    onMutate: async (message) => {
      const key = ['chat', partnerId];
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<ChatMessage[]>(key);

      if (user) {
        const tempMsg: ChatMessage = {
          _id: `optimistic-${Date.now()}`,
          trainerId: user.role === 'trainer' ? user._id : partnerId,
          memberId: user.role === 'member' ? user._id : partnerId,
          senderId: user._id,
          senderName: user.name,
          senderRole: user.role,
          message,
          createdAt: new Date().toISOString(),
        };
        qc.setQueryData<ChatMessage[]>(key, (old) => [...(old ?? []), tempMsg]);
      }
      return { previous };
    },
    onError: (err, _msg, context) => {
      if (context?.previous) {
        qc.setQueryData(['chat', partnerId], context.previous);
      }
      addToast({
        title: 'Message failed to send',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
    onSuccess: (saved, message) => {
      qc.setQueryData<ChatMessage[]>(['chat', partnerId], (old) => {
        const current = old ?? [];
        if (current.some((m) => m._id === saved._id)) return current;
        const withoutTemp = current.filter(
          (m) => !(m._id.startsWith('optimistic-') && m.message === message),
        );
        return [...withoutTemp, saved];
      });
    },
  });
}

export function useClearChat(partnerId: string) {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);

  return useMutation({
    mutationFn: async () => {
      await api.delete(`/chat/${partnerId}`);
    },
    onMutate: async () => {
      const key = ['chat', partnerId];
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<ChatMessage[]>(key);
      qc.setQueryData<ChatMessage[]>(key, []);
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        qc.setQueryData(['chat', partnerId], context.previous);
      }
      addToast({
        title: 'Failed to clear chat',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
    onSuccess: () => {
      addToast({
        title: 'Chat Cleared',
        description: 'Conversation history deleted.',
        variant: 'cyan',
      });
    },
  });
}

export function useDeleteChatMessage(partnerId: string) {
  const qc = useQueryClient();
  const addToast = useAppStore((s) => s.addToast);

  return useMutation({
    mutationFn: async (messageId: string) => {
      await api.delete(`/chat/${partnerId}/${messageId}`);
      return messageId;
    },
    onMutate: async (messageId) => {
      const key = ['chat', partnerId];
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<ChatMessage[]>(key);
      qc.setQueryData<ChatMessage[]>(key, (old) =>
        (old ?? []).filter((m) => m._id !== messageId),
      );
      return { previous };
    },
    onError: (err, _id, context) => {
      if (context?.previous) {
        qc.setQueryData(['chat', partnerId], context.previous);
      }
      addToast({
        title: 'Delete failed',
        description: getApiErrorMessage(err),
        variant: 'crimson',
      });
    },
  });
}
