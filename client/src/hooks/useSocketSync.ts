import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { connectSocket, disconnectSocket } from '../lib/socket';
import { useAppStore } from '../store/useAppStore';
import type {
  ChatMessage,
  DailyTelemetrySummary,
  DietPlan,
  DietPlanFeedback,
} from '../types';

export function useSocketSync() {
  const user = useAppStore((s) => s.user);
  const setSocketConnected = useAppStore((s) => s.setSocketConnected);
  const setUserPresence = useAppStore((s) => s.setUserPresence);
  const setOnlineUserIds = useAppStore((s) => s.setOnlineUserIds);
  const setPlanTyping = useAppStore((s) => s.setPlanTyping);
  const setPartnerTyping = useAppStore((s) => s.setPartnerTyping);
  const incrementUnread = useAppStore((s) => s.incrementUnread);
  const addToast = useAppStore((s) => s.addToast);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) {
      disconnectSocket();
      setSocketConnected(false);
      return;
    }

    const socket = connectSocket();

    const onConnect = () => {
      setSocketConnected(true);
      socket.emit('presence:ping');
    };

    const onDisconnect = () => {
      setSocketConnected(false);
    };

    let refreshingSocketAuth = false;
    const onConnectError = () => {
      setSocketConnected(false);
      if (refreshingSocketAuth) return;
      refreshingSocketAuth = true;
      api
        .post('/auth/refresh')
        .then(() => {
          if (!socket.connected) socket.connect();
        })
        .catch(() => undefined)
        .finally(() => {
          refreshingSocketAuth = false;
        });
    };

    const onPresencePong = (payload: { onlineUserIds: string[] }) => {
      setOnlineUserIds(payload.onlineUserIds);
    };

    const onPresenceStatus = (payload: { userId: string; online: boolean }) => {
      setUserPresence(payload.userId, payload.online);
    };

    const onNutritionUpdated = (summary: DailyTelemetrySummary) => {
      if (summary.userId === user._id) {
        queryClient.setQueryData(
          ['daily-nutrition', summary.date, 'self'],
          summary,
        );
        if (
          summary.targets &&
          (summary.targets.calories !== user.dailyTargets.calories ||
            summary.targets.protein !== user.dailyTargets.protein)
        ) {
          useAppStore.getState().setUser({
            ...user,
            dailyTargets: summary.targets,
          });
        }
      } else {
        queryClient.setQueryData(
          ['daily-nutrition', summary.date, summary.userId],
          summary,
        );
        queryClient.invalidateQueries({ queryKey: ['trainer-members'] });
      }
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    };

    const onDietPlanAssigned = (plan: DietPlan) => {
      queryClient.invalidateQueries({ queryKey: ['diet-plans'] });
      if (user.role === 'member') {
        addToast({
          title: 'New Diet Protocol Assigned',
          description: `"${plan.title}" (${plan.targetCalories} kcal/day) is now active.`,
          variant: 'cyan',
        });
      }
    };

    const onTrainerFeedback = (payload: {
      dietPlanId: string;
      feedback: DietPlanFeedback;
    }) => {
      // Patch TanStack Query cache directly without redundant HTTP refetches
      queryClient.setQueriesData<DietPlan[]>(
        { queryKey: ['diet-plans'] },
        (old) => {
          if (!old) return old;
          return old.map((plan) => {
            if (plan._id !== payload.dietPlanId) return plan;
            const currentMsgs = plan.feedbackMessages ?? [];
            const exists = currentMsgs.some(
              (m) => m._id && m._id === payload.feedback._id,
            );
            if (exists) return plan;
            const withoutTemp = currentMsgs.filter(
              (m) =>
                !(
                  m._id?.startsWith('optimistic-') &&
                  String(m.senderId) === String(payload.feedback.senderId) &&
                  m.message === payload.feedback.message
                ),
            );
            return {
              ...plan,
              feedbackMessages: [...withoutTemp, payload.feedback],
            };
          });
        },
      );

      setPlanTyping(payload.dietPlanId, payload.feedback.senderName, false);

      if (payload.feedback.senderId !== user._id) {
        addToast({
          title: `Message from ${payload.feedback.senderName}`,
          description: payload.feedback.message,
          variant: 'violet',
        });
      }
    };

    const onTrainerFeedbackCleared = (payload: { dietPlanId: string }) => {
      queryClient.setQueriesData<DietPlan[]>(
        { queryKey: ['diet-plans'] },
        (old) => {
          if (!old) return old;
          return old.map((plan) =>
            plan._id === payload.dietPlanId
              ? { ...plan, feedbackMessages: [] }
              : plan,
          );
        },
      );
    };

    const onTrainerFeedbackDeleted = (payload: {
      dietPlanId: string;
      messageId: string;
    }) => {
      queryClient.setQueriesData<DietPlan[]>(
        { queryKey: ['diet-plans'] },
        (old) => {
          if (!old) return old;
          return old.map((plan) =>
            plan._id === payload.dietPlanId
              ? {
                  ...plan,
                  feedbackMessages: plan.feedbackMessages.filter(
                    (m) => m._id !== payload.messageId,
                  ),
                }
              : plan,
          );
        },
      );
    };

    const onTrainerTyping = (payload: {
      dietPlanId: string;
      senderId: string;
      senderName: string;
      isTyping: boolean;
    }) => {
      if (payload.senderId === user._id) return;
      setPlanTyping(payload.dietPlanId, payload.senderName, payload.isTyping);
    };

    const onChatMessage = (msg: ChatMessage) => {
      const partnerId =
        user.role === 'trainer' || user.role === 'admin'
          ? msg.memberId
          : msg.trainerId;

      queryClient.setQueryData<ChatMessage[]>(['chat', partnerId], (old) => {
        const current = old ?? [];
        if (current.some((m) => m._id === msg._id)) return current;
        const withoutTemp = current.filter(
          (m) =>
            !(
              m._id.startsWith('optimistic-') &&
              String(m.senderId) === String(msg.senderId) &&
              m.message === msg.message
            ),
        );
        return [...withoutTemp, msg];
      });

      setPartnerTyping(partnerId, msg.senderName, false);

      if (String(msg.senderId) !== String(user._id)) {
        incrementUnread(partnerId);
        addToast({
          title: `Message from ${msg.senderName}`,
          description: msg.message,
          variant: 'violet',
        });
      }
    };

    const onChatCleared = (payload: {
      trainerId: string;
      memberId: string;
    }) => {
      const partnerId =
        user.role === 'trainer' || user.role === 'admin'
          ? payload.memberId
          : payload.trainerId;
      queryClient.setQueryData<ChatMessage[]>(['chat', partnerId], []);
    };

    const onChatDeleted = (payload: {
      trainerId: string;
      memberId: string;
      messageId: string;
    }) => {
      const partnerId =
        user.role === 'trainer' || user.role === 'admin'
          ? payload.memberId
          : payload.trainerId;
      queryClient.setQueryData<ChatMessage[]>(['chat', partnerId], (old) =>
        (old ?? []).filter((m) => m._id !== payload.messageId),
      );
    };

    const onChatTyping = (payload: {
      partnerId: string;
      senderId: string;
      senderName: string;
      isTyping: boolean;
    }) => {
      if (String(payload.senderId) === String(user._id)) return;
      setPartnerTyping(payload.partnerId, payload.senderName, payload.isTyping);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('presence:pong', onPresencePong);
    socket.on('presence:status', onPresenceStatus);
    socket.on('nutrition:updated', onNutritionUpdated);
    socket.on('dietPlan:assigned', onDietPlanAssigned);
    socket.on('trainer:feedback', onTrainerFeedback);
    socket.on('trainer:feedbackCleared', onTrainerFeedbackCleared);
    socket.on('trainer:feedbackDeleted', onTrainerFeedbackDeleted);
    socket.on('trainer:typing', onTrainerTyping);
    socket.on('chat:message', onChatMessage);
    socket.on('chat:cleared', onChatCleared);
    socket.on('chat:deleted', onChatDeleted);
    socket.on('chat:typing', onChatTyping);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('presence:pong', onPresencePong);
      socket.off('presence:status', onPresenceStatus);
      socket.off('nutrition:updated', onNutritionUpdated);
      socket.off('dietPlan:assigned', onDietPlanAssigned);
      socket.off('trainer:feedback', onTrainerFeedback);
      socket.off('trainer:feedbackCleared', onTrainerFeedbackCleared);
      socket.off('trainer:feedbackDeleted', onTrainerFeedbackDeleted);
      socket.off('trainer:typing', onTrainerTyping);
      socket.off('chat:message', onChatMessage);
      socket.off('chat:cleared', onChatCleared);
      socket.off('chat:deleted', onChatDeleted);
      socket.off('chat:typing', onChatTyping);
    };
  }, [
    user,
    queryClient,
    setSocketConnected,
    setUserPresence,
    setOnlineUserIds,
    setPlanTyping,
    setPartnerTyping,
    incrementUnread,
    addToast,
  ]);
}
