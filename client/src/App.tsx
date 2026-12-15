import { useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { QuickLogModal } from './components/layout/QuickLogModal';
import { ToastContainer } from './components/ui/ToastContainer';
import { useSocketSync } from './hooks/useSocketSync';
import { api } from './lib/api';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { DietPlanPage } from './pages/DietPlanPage';
import { FoodsPage } from './pages/FoodsPage';
import { ProfilePage } from './pages/ProfilePage';
import { TrainerHubPage } from './pages/TrainerHubPage';
import { useAppStore } from './store/useAppStore';
import type { User } from './types';

function ProtectedLayout({ children }: { children: ReactNode }) {
  const user = useAppStore((s) => s.user);
  const authInitialized = useAppStore((s) => s.authInitialized);

  if (!authInitialized) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="flex items-center gap-3 text-xs font-mono text-cyan-700">
          <span className="w-3 h-3 rounded-full bg-[#84CC16] animate-ping" />
          <span>INITIALIZING EAT TO TRAIN TELEMETRY...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return <AppShell>{children}</AppShell>;
}

export default function App() {
  const user = useAppStore((s) => s.user);
  const setUser = useAppStore((s) => s.setUser);
  const setAuthInitialized = useAppStore((s) => s.setAuthInitialized);

  useSocketSync();

  useEffect(() => {
    let active = true;
    api
      .get<{ success: boolean; data: { user: User } }>('/auth/me')
      .then((res) => {
        if (active) setUser(res.data.data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthInitialized(true);
      });

    return () => {
      active = false;
    };
  }, [setUser, setAuthInitialized]);

  return (
    <>
      <Routes>
        <Route
          path="/auth"
          element={user ? <Navigate to="/" replace /> : <AuthPage />}
        />
        <Route
          path="/"
          element={
            <ProtectedLayout>
              {user?.role === 'trainer' || user?.role === 'admin' ? (
                <TrainerHubPage />
              ) : (
                <DashboardPage />
              )}
            </ProtectedLayout>
          }
        />
        <Route
          path="/my-telemetry"
          element={
            <ProtectedLayout>
              <DashboardPage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/foods"
          element={
            <ProtectedLayout>
              <FoodsPage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/plans"
          element={
            <ProtectedLayout>
              <DietPlanPage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/trainer"
          element={
            <ProtectedLayout>
              <TrainerHubPage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/analytics"
          element={
            <ProtectedLayout>
              <AnalyticsPage />
            </ProtectedLayout>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedLayout>
              <ProfilePage />
            </ProtectedLayout>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {user && <QuickLogModal />}
      <ToastContainer />
    </>
  );
}
