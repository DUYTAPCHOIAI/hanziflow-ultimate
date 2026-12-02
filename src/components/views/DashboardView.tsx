import {
  ArrowRight,
  Flame,
  GraduationCap,
  Play,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeStudyStreak } from '../../lib/db';
import {
  build7DayForecast,
  isItemDue,
  isItemMastered,
  isItemNew,
  isItemWeak,
  toLocalDateKey,
} from '../../lib/fsrsEngine';
import {
  CATEGORY_META,
  type AppSettings,
  type Category,
  type ReviewLog,
  type StudyItem,
  type StudyModeKey,
} from '../../types/schema';

interface DashboardViewProps {
  items: StudyItem[];
  logs: ReviewLog[];
  settings: AppSettings;
  onStartStudy: (mode?: StudyModeKey, category?: Category | 'ALL' | 'RESCUE') => void;
  onOpenWeakness: () => void;
}

const ORDERED_CATEGORIES: Category[] = [
  'HSK1',
  'HSK2',
  'HSK3',
  'HSK4',
  'HSK5',
  'BUSINESS',
  'SPOKEN',
  'IDIOM',
  'CONFUSABLE',
];

export function DashboardView({
  items,
  logs,
  settings,
  onStartStudy,
  onOpenWeakness,
}: DashboardViewProps) {
  const [nowMs] = useState(() => Date.now());

  const stats = useMemo(() => {
    const dueCount = items.filter((i) => isItemDue(i, nowMs)).length;
    const newCount = items.filter((i) => isItemNew(i)).length;
    const masteredCount = items.filter((i) => isItemMastered(i)).length;
    const weakCount = items.filter((i) => isItemWeak(i)).length;
    const learnedCount = items.filter((i) => i.fsrs.reps > 0).length;

    const correctLogs = logs.filter((l) => l.isCorrect).length;
    const accuracy = logs.length > 0 ? Math.round((correctLogs / logs.length) * 100) : 0;

    return { dueCount, newCount, masteredCount, weakCount, learnedCount, accuracy };
  }, [items, logs, nowMs]);

  const streakInfo = useMemo(() => computeStudyStreak(logs), [logs]);
  const forecastData = useMemo(() => build7DayForecast(items, new Date(nowMs)), [items, nowMs]);

  // Build 90-day GitHub-style Heatmap cells
  const heatmapDays = useMemo(() => {
    const today = new Date(nowMs);
    const cells: Array<{ dateKey: string; label: string; count: number; level: number }> = [];
    for (let i = 89; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const key = toLocalDateKey(d);
      const count = streakInfo.dailyMap.get(key) ?? 0;
      const level = count === 0 ? 0 : count < 10 ? 1 : count < 25 ? 2 : count < 45 ? 3 : 4;
      cells.push({
        dateKey: key,
        label: `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`,
        count,
        level,
      });
    }
    return cells;
  }, [nowMs, streakInfo.dailyMap]);

  // Mastery Breakdown per Category
  const categoryBreakdown = useMemo(() => {
    return ORDERED_CATEGORIES.map((cat) => {
      const catItems = items.filter((i) => i.category === cat);
      const total = catItems.length;
      const mastered = catItems.filter((i) => isItemMastered(i)).length;
      const learning = catItems.filter((i) => i.fsrs.reps > 0 && !isItemMastered(i)).length;
      const due = catItems.filter((i) => isItemDue(i, nowMs)).length;
      const masteryPct = total > 0 ? Math.round(((mastered + learning * 0.45) / total) * 100) : 0;
      return {
        category: cat,
        meta: CATEGORY_META[cat],
        total,
        mastered,
        learning,
        due,
        masteryPct: Math.min(100, masteryPct),
      };
    });
  }, [items, nowMs]);

  const goalPct = Math.min(
    100,
    Math.round((streakInfo.todayCount / Math.max(1, settings.dailyReviewGoal)) * 100),
  );
  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (goalPct / 100) * ringCirc;

  const isDark = settings.theme === 'dark';

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="paper-card flex flex-col justify-between gap-5 rounded-3xl p-6 sm:flex-row sm:items-center sm:p-7">
        <div className="space-y-2">
          <p className="text-xs font-bold tracking-wider text-[#C83E37] uppercase dark:text-rose-400">
            HanziFlow Ultimate · FSRS-5 Thông Minh
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-100">
            Chào mừng trở lại hành trình chinh phục Tiếng Trung
          </h1>
          <p className="max-w-xl text-sm text-stone-600 dark:text-stone-400">
            Hiện có <strong>{stats.dueCount}</strong> thẻ đến hạn ôn và{' '}
            <strong>{Math.min(stats.newCount, settings.dailyNewLimit)}</strong> thẻ mới sẵn sàng
            cho phiên học xen kẽ hôm nay.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onStartStudy('interleaved', 'ALL')}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#C83E37] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#A82C25] active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" />
              Bắt đầu phiên ôn tập ngay
            </button>
            <button
              type="button"
              onClick={() => onStartStudy('ai_workshop', 'ALL')}
              className="inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-bold text-stone-700 transition hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              <Sparkles className="h-4 w-4 text-amber-600" />
              Xưởng Viết Luận AI
            </button>
          </div>
        </div>

        {/* Daily Goal Ring */}
        <div className="flex shrink-0 items-center gap-4 self-start rounded-2xl border border-stone-200/80 bg-stone-50/70 px-5 py-4 sm:self-center dark:border-stone-800 dark:bg-stone-900/50">
          <div className="relative h-24 w-24">
            <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
              <circle
                cx="48"
                cy="48"
                r={ringRadius}
                fill="none"
                stroke={isDark ? '#27272a' : '#e7e5df'}
                strokeWidth="8"
              />
              <circle
                cx="48"
                cy="48"
                r={ringRadius}
                fill="none"
                stroke="#C83E37"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-extrabold text-stone-900 dark:text-stone-100">
                {goalPct}%
              </span>
              <span className="text-[10px] font-medium text-stone-500">Mục tiêu</span>
            </div>
          </div>
          <div className="text-xs">
            <p className="font-bold text-stone-900 dark:text-stone-100">Hôm nay</p>
            <p className="mt-0.5 text-lg font-extrabold text-[#C83E37] dark:text-rose-400">
              {streakInfo.todayCount} / {settings.dailyReviewGoal}
            </p>
            <p className="text-stone-500">lượt ôn tập</p>
          </div>
        </div>
      </section>

      {/* Core KPI Row */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="paper-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Chuỗi ngày học</span>
            <Flame className="h-4 w-4 text-orange-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            {streakInfo.currentStreak} ngày
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Kỷ lục: {streakInfo.longestStreak} ngày liên tiếp
          </p>
        </div>

        <div className="paper-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Kho kiến thức</span>
            <GraduationCap className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            {items.length} thẻ
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Đã học {stats.learnedCount} · Thành thạo {stats.masteredCount}
          </p>
        </div>

        <div className="paper-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Độ chính xác ôn tập</span>
            <Target className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            {logs.length > 0 ? `${stats.accuracy}%` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Mục tiêu FSRS: {Math.round(settings.targetRetention * 100)}%
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenWeakness}
          className="paper-card group rounded-2xl p-4 text-left transition hover:border-rose-300 dark:hover:border-rose-800"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Cần Giải Cứu</span>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-rose-700 dark:text-rose-400">
            {stats.weakCount} thẻ
          </p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 group-hover:text-[#C83E37]">
            Xem danh sách giải cứu <ArrowRight className="h-3 w-3" />
          </p>
        </button>
      </section>

      {/* Charts Grid: 90-Day Heatmap + 7-Day FSRS Workload Forecast */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* 90-Day Heatmap */}
        <div className="paper-card rounded-3xl p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Biểu đồ đều đặn (90 ngày gần nhất)
              </h2>
              <p className="text-xs text-stone-500">
                Tổng cộng {logs.length} lượt ôn đã ghi nhận trên thiết bị này
              </p>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-stone-500">
              <span>Ít</span>
              {[0, 1, 2, 3, 4].map((lvl) => (
                <span
                  key={lvl}
                  className={`h-3 w-3 rounded-[3px] ${
                    lvl === 0
                      ? 'bg-stone-100 dark:bg-stone-800'
                      : lvl === 1
                        ? 'bg-emerald-200 dark:bg-emerald-900/70'
                        : lvl === 2
                          ? 'bg-emerald-400 dark:bg-emerald-700'
                          : lvl === 3
                            ? 'bg-emerald-500 dark:bg-emerald-500'
                            : 'bg-emerald-700 dark:bg-emerald-400'
                  }`}
                />
              ))}
              <span>Nhiều</span>
            </div>
          </div>

          <div className="grid grid-cols-15 gap-1.5 sm:grid-cols-18">
            {heatmapDays.map((cell) => {
              const colorCls =
                cell.level === 0
                  ? 'bg-stone-100 dark:bg-stone-800/90'
                  : cell.level === 1
                    ? 'bg-emerald-200 dark:bg-emerald-900/70'
                    : cell.level === 2
                      ? 'bg-emerald-400 dark:bg-emerald-700'
                      : cell.level === 3
                        ? 'bg-emerald-500 dark:bg-emerald-500'
                        : 'bg-emerald-700 dark:bg-emerald-400';

              return (
                <div
                  key={cell.dateKey}
                  title={`${cell.label}: ${cell.count} lượt ôn`}
                  className={`aspect-square rounded-[4px] transition-transform hover:scale-125 ${colorCls}`}
                />
              );
            })}
          </div>
        </div>

        {/* 7-Day FSRS Workload Forecast */}
        <div className="paper-card rounded-3xl p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-1.5 text-base font-bold text-stone-900 dark:text-stone-100">
                <TrendingUp className="h-4 w-4 text-[#C83E37]" />
                Dự báo khối lượng ôn 7 ngày tới (FSRS-5)
              </h2>
              <p className="text-xs text-stone-500">
                Số thẻ đến hạn ôn theo đường cong quên của từng thẻ
              </p>
            </div>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={forecastData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={isDark ? '#27272a' : '#e7e5df'}
                />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fontSize: 11, fill: isDark ? '#9ca3af' : '#57534e' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: isDark ? '#9ca3af' : '#57534e' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)' }}
                  contentStyle={{
                    backgroundColor: isDark ? '#171a21' : '#ffffff',
                    borderColor: isDark ? '#2a303d' : '#e7e5df',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${value} thẻ đến hạn`, 'Khối lượng']}
                />
                <Bar dataKey="dueCount" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  {forecastData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.isToday ? '#C83E37' : isDark ? '#52525b' : '#a8a29e'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Mastery Bars across all 9 Categories */}
      <section className="paper-card rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              Mức độ thành thạo theo từng bộ thẻ
            </h2>
            <p className="text-xs text-stone-500">
              Nhấn vào bất kỳ bộ thẻ nào để bắt đầu ôn tập tập trung ngay lập tức
            </p>
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {categoryBreakdown.map(({ category, meta, total, mastered, learning, due, masteryPct }) => (
            <button
              key={category}
              type="button"
              onClick={() =>
                onStartStudy(
                  category === 'CONFUSABLE' ? 'grammar' : 'interleaved',
                  category,
                )
              }
              className="group rounded-2xl border border-stone-200/80 bg-stone-50/50 p-4 text-left transition hover:border-stone-300 hover:bg-white dark:border-stone-800 dark:bg-stone-900/40 dark:hover:border-stone-700 dark:hover:bg-stone-900"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  {meta.label}
                </span>
                <span className="text-xs font-extrabold" style={{ color: meta.color }}>
                  {masteryPct}%
                </span>
              </div>

              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-stone-200/80 dark:bg-stone-800">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${masteryPct}%`, backgroundColor: meta.color }}
                />
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[11px] text-stone-500">
                <span>
                  {total} thẻ · {mastered} vững · {learning} đang học
                </span>
                {due > 0 && (
                  <span className="font-bold text-[#C83E37] dark:text-rose-400">
                    {due} đến hạn
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
