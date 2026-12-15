import { create } from 'zustand';
import { getTodayDateString } from '../lib/nutrition';
import type { MealCategory, User } from '../types';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'lime' | 'cyan' | 'violet' | 'amber' | 'crimson';
}

interface AppState {
  user: User | null;
  authInitialized: boolean;
  selectedDate: string;
  sidebarCollapsed: boolean;
  quickLogOpen: boolean;
  quickLogMealType: MealCategory;
  socketConnected: boolean;
  onlineUserIds: Record<string, boolean>;
  typingByPlan: Record<string, { senderName: string; isTyping: boolean }>;
  typingByPartner: Record<string, { senderName: string; isTyping: boolean }>;
  unreadByPartner: Record<string, number>;
  toasts: ToastMessage[];

  setUser: (user: User | null) => void;
  setAuthInitialized: (ready: boolean) => void;
  setSelectedDate: (date: string) => void;
  toggleSidebar: () => void;
  openQuickLog: (mealType?: MealCategory) => void;
  closeQuickLog: () => void;
  setSocketConnected: (connected: boolean) => void;
  setUserPresence: (userId: string, online: boolean) => void;
  setOnlineUserIds: (ids: string[]) => void;
  setPlanTyping: (dietPlanId: string, senderName: string, isTyping: boolean) => void;
  setPartnerTyping: (partnerId: string, senderName: string, isTyping: boolean) => void;
  incrementUnread: (partnerId: string) => void;
  clearUnread: (partnerId: string) => void;
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  removeToast: (id: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  authInitialized: false,
  selectedDate: getTodayDateString(),
  sidebarCollapsed: false,
  quickLogOpen: false,
  quickLogMealType: 'Breakfast',
  socketConnected: false,
  onlineUserIds: {},
  typingByPlan: {},
  typingByPartner: {},
  unreadByPartner: {},
  toasts: [],

  setUser: (user) => set({ user }),
  setAuthInitialized: (authInitialized) => set({ authInitialized }),
  setSelectedDate: (selectedDate) => set({ selectedDate }),
  toggleSidebar: () =>
    set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  openQuickLog: (mealType) =>
    set((s) => ({
      quickLogOpen: true,
      quickLogMealType: mealType ?? s.quickLogMealType,
    })),
  closeQuickLog: () => set({ quickLogOpen: false }),
  setSocketConnected: (socketConnected) => set({ socketConnected }),
  setUserPresence: (userId, online) =>
    set((s) => ({
      onlineUserIds: { ...s.onlineUserIds, [userId]: online },
    })),
  setOnlineUserIds: (ids) =>
    set(() => {
      const map: Record<string, boolean> = {};
      for (const id of ids) map[id] = true;
      return { onlineUserIds: map };
    }),
  setPlanTyping: (dietPlanId, senderName, isTyping) =>
    set((s) => ({
      typingByPlan: {
        ...s.typingByPlan,
        [dietPlanId]: { senderName, isTyping },
      },
    })),
  setPartnerTyping: (partnerId, senderName, isTyping) =>
    set((s) => ({
      typingByPartner: {
        ...s.typingByPartner,
        [partnerId]: { senderName, isTyping },
      },
    })),
  incrementUnread: (partnerId) =>
    set((s) => ({
      unreadByPartner: {
        ...s.unreadByPartner,
        [partnerId]: (s.unreadByPartner[partnerId] ?? 0) + 1,
      },
    })),
  clearUnread: (partnerId) =>
    set((s) => {
      if (!s.unreadByPartner[partnerId]) return s;
      const next = { ...s.unreadByPartner };
      delete next[partnerId];
      return { unreadByPartner: next };
    }),
  addToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({
      toasts: [...s.toasts.slice(-4), { ...toast, id }],
    }));
    setTimeout(() => {
      set((s) => ({
        toasts: s.toasts.filter((t) => t.id !== id),
      }));
    }, 4500);
  },
  removeToast: (id) =>
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    })),
}));
