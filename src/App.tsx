import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Database,
  Download,
  LayoutDashboard,
  Library,
  Moon,
  Settings,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { StudyWorkspace } from './components/study/StudyWorkspace';
import { DashboardView } from './components/views/DashboardView';
import { DataManagerView } from './components/views/DataManagerView';
import { DeckBrowserView } from './components/views/DeckBrowserView';
import { SettingsView } from './components/views/SettingsView';
import { WeaknessTrackerView } from './components/views/WeaknessTrackerView';
import {
  db,
  DEFAULT_SETTINGS,
  ensureDatabaseReady,
  getFallbackSnapshot,
  getStorageMode,
  subscribeFallbackStore,
  updateSettings,
} from './lib/db';
import { isItemDue, isItemWeak } from './lib/fsrsEngine';
import type { AppSettings, AppTab, Category, StudyItem, StudyModeKey } from './types/schema';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const NAV_ITEMS: Array<{
  key: AppTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { key: 'dashboard', label: 'Tổng quan', shortLabel: 'Tổng quan', icon: LayoutDashboard },
  { key: 'study', label: 'Phòng học (7 Chế độ)', shortLabel: 'Học tập', icon: BookOpen },
  { key: 'decks', label: 'Kho thẻ & Từ điển', shortLabel: 'Kho thẻ', icon: Library },
  { key: 'weakness', label: 'Cần Giải Cứu', shortLabel: 'Giải cứu', icon: ShieldAlert },
  { key: 'data', label: 'Nhập / Sao lưu', shortLabel: 'Dữ liệu', icon: Database },
  { key: 'settings', label: 'Cài đặt', shortLabel: 'Cài đặt', icon: Settings },
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [fallbackTick, setFallbackTick] = useState(0);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [studyModeIntent, setStudyModeIntent] = useState<StudyModeKey>('interleaved');
  const [studyCategoryIntent, setStudyCategoryIntent] = useState<Category | 'ALL' | 'RESCUE'>(
    'ALL',
  );
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  // Initialize Dexie & auto-seed 106 rich items on first load (never overwriting existing data)
  useEffect(() => {
    let active = true;
    const unsub = subscribeFallbackStore(() => {
      if (active) setFallbackTick((t) => t + 1);
    });
    ensureDatabaseReady().finally(() => {
      if (active) {
        setFallbackTick((t) => t + 1);
        setReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Capture PWA Install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const dbItems = useLiveQuery(
    () => db.studyItems.toArray().catch(() => [] as StudyItem[]),
    [],
    [] as StudyItem[],
  );
  const dbLogs = useLiveQuery(() => db.reviewLogs.toArray().catch(() => []), [], []);
  const dbEssays = useLiveQuery(() => db.essayRecords.toArray().catch(() => []), [], []);
  const dbSettings = useLiveQuery(
    () => db.settings.get('default').catch(() => DEFAULT_SETTINGS),
    [],
    DEFAULT_SETTINGS,
  );

  const fallbackSnap = useMemo(() => {
    void fallbackTick;
    return getFallbackSnapshot();
  }, [fallbackTick]);

  const items = fallbackSnap ? fallbackSnap.studyItems : dbItems;
  const logs = fallbackSnap ? fallbackSnap.reviewLogs : dbLogs;
  const essays = fallbackSnap ? fallbackSnap.essayRecords : dbEssays;
  const settings: AppSettings = fallbackSnap
    ? fallbackSnap.settings
    : (dbSettings ?? DEFAULT_SETTINGS);
  const storageMode = fallbackSnap ? fallbackSnap.storageMode : getStorageMode();

  // Apply Dark/Light theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const [nowMs] = useState(() => Date.now());
  const dueCount = useMemo(() => {
    return items.filter((i) => isItemDue(i, nowMs)).length;
  }, [items, nowMs]);

  const weakCount = useMemo(() => items.filter((i) => isItemWeak(i)).length, [items]);

  const handleUpdateSettings = async (patch: Partial<Omit<AppSettings, 'id'>>) => {
    await updateSettings(patch);
  };

  const handleStartStudy = (
    mode: StudyModeKey = 'interleaved',
    category: Category | 'ALL' | 'RESCUE' = 'ALL',
  ) => {
    setStudyModeIntent(mode);
    setStudyCategoryIntent(category);
    setActiveTab('study');
  };

  const handleInstallPWA = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  if (!ready) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="font-hanzi flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C83E37] text-3xl font-bold text-white shadow-md">
          流
        </div>
        <p className="text-sm font-bold text-stone-800 dark:text-stone-200">
          Đang khởi tạo kho dữ liệu HanziFlow Ultimate...
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--surface-bg)] text-[var(--text-primary)] lg:flex-row">
      {/* ==================== DESKTOP SIDEBAR ==================== */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 py-5 lg:flex">
        <div className="space-y-6">
          {/* Brand Seal */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex w-full items-center gap-3 rounded-2xl px-2 py-1 text-left"
          >
            <div className="font-hanzi flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C83E37] text-xl font-bold text-white shadow-xs">
              流
            </div>
            <div>
              <p className="text-base font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
                HanziFlow
              </p>
              <p className="text-[11px] font-semibold text-stone-500">Ultimate · FSRS-5</p>
            </div>
          </button>

          {/* Navigation */}
          <nav className="space-y-1" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((nav) => {
              const Icon = nav.icon;
              const active = activeTab === nav.key;
              const badge =
                nav.key === 'study' && dueCount > 0
                  ? dueCount
                  : nav.key === 'weakness' && weakCount > 0
                    ? weakCount
                    : null;

              return (
                <button
                  key={nav.key}
                  type="button"
                  onClick={() => setActiveTab(nav.key)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-rose-50 text-[#C83E37] dark:bg-rose-950/40 dark:text-rose-400'
                      : 'text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{nav.label}</span>
                  </span>
                  {badge !== null && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        nav.key === 'weakness'
                          ? 'bg-rose-600 text-white'
                          : 'bg-[#C83E37]/15 text-[#C83E37] dark:text-rose-300'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
          {installEvent && (
            <button
              type="button"
              onClick={() => void handleInstallPWA()}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900"
            >
              <Download className="h-3.5 w-3.5" />
              Cài ứng dụng Offline (PWA)
            </button>
          )}
          <div className="flex items-center justify-between px-2">
            <span className="text-[11px] font-medium text-stone-500">
              {items.length} thẻ ·{' '}
              {storageMode === 'indexeddb'
                ? 'IndexedDB'
                : storageMode === 'localstorage'
                  ? 'LocalStorage'
                  : 'Bộ nhớ tạm'}
            </span>
            <button
              type="button"
              onClick={() =>
                void handleUpdateSettings({
                  theme: settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
              title="Chuyển Sáng / Tối"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* ==================== MOBILE TOP BAR ==================== */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--surface-card)]/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="flex items-center gap-2.5"
        >
          <div className="font-hanzi flex h-8 w-8 items-center justify-center rounded-lg bg-[#C83E37] text-base font-bold text-white">
            流
          </div>
          <span className="text-sm font-extrabold text-stone-900 dark:text-stone-100">
            HanziFlow Ultimate
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          {installEvent && (
            <button
              type="button"
              onClick={() => void handleInstallPWA()}
              className="rounded-lg bg-[#C83E37] px-2.5 py-1.5 text-[11px] font-bold text-white"
            >
              Cài PWA
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              void handleUpdateSettings({
                theme: settings.theme === 'dark' ? 'light' : 'dark',
              })
            }
            className="rounded-lg p-2 text-stone-600 dark:text-stone-300"
            aria-label="Đổi giao diện Sáng Tối"
          >
            {settings.theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* ==================== MAIN CONTENT AREA ==================== */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:py-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            items={items}
            logs={logs}
            settings={settings}
            onStartStudy={handleStartStudy}
            onOpenWeakness={() => setActiveTab('weakness')}
          />
        )}

        {activeTab === 'study' && (
          <StudyWorkspace
            key={`${studyModeIntent}-${studyCategoryIntent}`}
            allItems={items}
            settings={settings}
            initialMode={studyModeIntent}
            initialCategory={studyCategoryIntent}
            onUpdateSettings={(patch) => void handleUpdateSettings(patch)}
            onGoToSettings={() => setActiveTab('settings')}
            onGoToWeakness={() => setActiveTab('weakness')}
          />
        )}

        {activeTab === 'decks' && (
          <DeckBrowserView
            items={items}
            settings={settings}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'weakness' && (
          <WeaknessTrackerView
            items={items}
            settings={settings}
            onLaunchRescueSession={() => handleStartStudy('vocab', 'RESCUE')}
          />
        )}

        {activeTab === 'data' && (
          <DataManagerView
            items={items}
            settings={settings}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            items={items}
            logs={logs}
            essays={essays}
            onUpdateSettings={handleUpdateSettings}
          />
        )}
      </main>

      {/* ==================== MOBILE BOTTOM NAV ==================== */}
      <nav
        className="fixed right-0 bottom-0 left-0 z-30 grid grid-cols-6 border-t border-[var(--border-hairline)] bg-[var(--surface-card)]/95 px-1 py-1.5 backdrop-blur-md lg:hidden"
        aria-label="Điều hướng di động"
      >
        {NAV_ITEMS.map((nav) => {
          const Icon = nav.icon;
          const active = activeTab === nav.key;
          const badge = nav.key === 'weakness' && weakCount > 0 ? weakCount : null;
          return (
            <button
              key={nav.key}
              type="button"
              onClick={() => setActiveTab(nav.key)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                active
                  ? 'text-[#C83E37] dark:text-rose-400'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{nav.shortLabel}</span>
              {badge !== null && (
                <span className="absolute top-1 right-2.5 h-2 w-2 rounded-full bg-rose-600" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
