import { useEffect, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Command,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  UserCheck,
  UserCircle2,
  Utensils,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { api } from '../../lib/api';
import { getTodayDateString, shiftDateString } from '../../lib/nutrition';
import { disconnectSocket } from '../../lib/socket';
import { useAppStore } from '../../store/useAppStore';
import { GymNutritionBackdrop } from '../theme/GymNutritionArtwork';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Activity;
  roles?: Array<'member' | 'trainer' | 'admin'>;
}

const MEMBER_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Telemetry', icon: Activity },
  { to: '/foods', label: 'Food Matrix', icon: Utensils },
  { to: '/plans', label: 'Diet Protocol', icon: ClipboardList },
  { to: '/analytics', label: 'Biometrics', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: UserCircle2 },
];

const TRAINER_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Trainer Dash', icon: UserCheck },
  { to: '/my-telemetry', label: 'My Intake', icon: Activity },
  { to: '/foods', label: 'Food Matrix', icon: Utensils },
  { to: '/plans', label: 'Protocols', icon: ClipboardList },
  { to: '/analytics', label: 'Biometrics', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: UserCircle2 },
];

export function AppShell({ children }: { children: ReactNode }) {
  const user = useAppStore((s) => s.user);
  const setUser = useAppStore((s) => s.setUser);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const openQuickLog = useAppStore((s) => s.openQuickLog);
  const socketConnected = useAppStore((s) => s.socketConnected);
  const navigate = useNavigate();

  const today = getTodayDateString();
  const isToday = selectedDate >= today;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openQuickLog();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openQuickLog]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      disconnectSocket();
      setUser(null);
      navigate('/auth');
    }
  };

  const visibleNav =
    user?.role === 'trainer' || user?.role === 'admin'
      ? TRAINER_NAV_ITEMS
      : MEMBER_NAV_ITEMS;

  return (
    <div className="relative min-h-screen bg-[#F8F9FA] biometric-grid-bg text-slate-900 flex">
      <GymNutritionBackdrop />
      {/* Desktop Collapsible Glass Sidebar */}
      <aside
        className={`hidden md:flex flex-col sticky top-0 h-screen z-30 glass-panel border-r border-slate-900/[0.08] transition-all duration-300 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex items-center justify-between px-4 h-16 border-b border-slate-900/[0.07]">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <img
              src="/logo.jpg"
              alt="Eat To Train Logo"
              className="w-10 h-10 rounded-xl object-contain bg-white border border-slate-200 p-0.5 shrink-0 shadow-sm"
            />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="text-sm font-extrabold tracking-wide leading-tight">
                  <span className="text-orange-500">EAT </span>
                  <span className="text-cyan-600">TO </span>
                  <span className="text-emerald-600">TRAIN</span>
                </p>
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 truncate">
                  Fuel Your Workout
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-900/[0.05] transition"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-slate-950 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.04]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.div
                        layoutId="activeNavPill"
                        transition={{
                          type: 'spring',
                          stiffness: 380,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#A3E635]/40 via-[#22D3EE]/20 to-white/60 border border-lime-500/45 shadow-neon-lime"
                      />
                    )}
                    <Icon
                      className={`w-4 h-4 relative z-10 shrink-0 ${
                        isActive ? 'text-lime-700' : ''
                      }`}
                    />
                    {!sidebarCollapsed && (
                      <span className="relative z-10 truncate">
                        {item.label}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {user && (
          <div className="p-3 border-t border-slate-900/[0.07] space-y-2">
            {!sidebarCollapsed && (
              <div className="px-3 py-2 rounded-xl bg-slate-100/85 border border-slate-200/80">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {user.name}
                </p>
                <div className="flex items-center justify-between mt-0.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-700 font-semibold">
                    {user.role}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">
                    {user.dailyTargets.calories} kcal
                  </span>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Top Command Bar */}
        <header className="sticky top-0 z-20 h-16 glass-panel border-b border-slate-900/[0.08] px-4 md:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.jpg"
              alt="Eat To Train"
              className="md:hidden w-9 h-9 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />

            {/* Date Navigator */}
            <div className="flex items-center gap-1 rounded-xl bg-white/80 border border-slate-200 p-1 shadow-sm">
              <button
                type="button"
                onClick={() =>
                  setSelectedDate(shiftDateString(selectedDate, -1))
                }
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
                aria-label="Previous day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1.5 px-2 text-xs font-mono text-slate-700 font-medium">
                <Calendar className="w-3.5 h-3.5 text-cyan-600" />
                <span>{isToday ? 'Today' : selectedDate}</span>
              </div>
              <button
                type="button"
                disabled={isToday}
                onClick={() => {
                  const next = shiftDateString(selectedDate, 1);
                  if (next <= today) setSelectedDate(next);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 disabled:pointer-events-none transition"
                aria-label="Next day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Quick-Log Trigger (Cmd/Ctrl + K) */}
            <button
              type="button"
              onClick={() => openQuickLog()}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#A3E635] hover:brightness-95 border border-lime-500/40 text-slate-950 text-xs font-bold transition shadow-neon-lime"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Quick Log</span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/60 text-[10px] font-mono text-slate-700 border border-slate-900/10">
                <Command className="w-2.5 h-2.5" />K
              </kbd>
            </button>

            {/* Live WebSocket Telemetry Status */}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono font-medium ${
                socketConnected
                  ? 'bg-cyan-50 border-cyan-200 text-cyan-700'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
              title={
                socketConnected
                  ? 'Real-time WebSocket stream active'
                  : 'Reconnecting real-time stream'
              }
            >
              {socketConnected ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-lime-500 animate-pulse" />
                  <Wifi className="w-3.5 h-3.5 hidden sm:block" />
                  <span className="hidden sm:inline">LIVE</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">SYNCING</span>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="relative z-10 flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Responsive Mobile Bottom Dock */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 glass-panel-elevated border-t border-slate-200 px-2 py-1.5 flex items-center justify-around">
        {visibleNav.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold transition ${
                  isActive ? 'text-lime-700' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
