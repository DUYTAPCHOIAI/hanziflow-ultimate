import { CheckCircle2, Play, ShieldAlert, Volume2 } from 'lucide-react';
import { useMemo } from 'react';
import { flagItemForRescue } from '../../lib/db';
import { getRetrievability, isItemWeak } from '../../lib/fsrsEngine';
import { speakChinese } from '../../lib/speech';
import { CATEGORY_META, type AppSettings, type StudyItem } from '../../types/schema';
import { HanziText } from '../shared/HanziText';

interface WeaknessTrackerViewProps {
  items: StudyItem[];
  settings: AppSettings;
  onLaunchRescueSession: () => void;
}

export function WeaknessTrackerView({
  items,
  settings,
  onLaunchRescueSession,
}: WeaknessTrackerViewProps) {
  const weakItems = useMemo(
    () =>
      items
        .filter((i) => isItemWeak(i))
        .sort((a, b) => b.fsrs.lapses - a.fsrs.lapses || b.fsrs.difficulty - a.fsrs.difficulty),
    [items],
  );

  return (
    <div className="space-y-5">
      <div className="paper-card flex flex-col justify-between gap-4 rounded-3xl p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400">
            <ShieldAlert className="h-5 w-5" />
            <span className="text-xs font-extrabold tracking-wider uppercase">
              Weakness Tracker · Tự động thu thập điểm yếu
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            Danh Sách Cần Giải Cứu ({weakItems.length} thẻ)
          </h1>
          <p className="mt-1 max-w-xl text-xs text-stone-600 dark:text-stone-400">
            Tự động gom các thẻ bạn trả lời sai trong <strong>Mini Sprint</strong>, bấm{' '}
            <strong>Quên (Again)</strong> hoặc có số lần quên (Lapses ≥ 2) cao để ôn tập trung.
          </p>
        </div>

        <button
          type="button"
          disabled={weakItems.length === 0}
          onClick={onLaunchRescueSession}
          className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[#C83E37] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#A82C25] disabled:opacity-45"
        >
          <Play className="h-4 w-4 fill-current" />
          Ôn giải cứu ngay
        </button>
      </div>

      {weakItems.length === 0 ? (
        <div className="paper-card rounded-3xl p-10 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            Sạch bóng điểm yếu!
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Hiện chưa có thẻ nào cần giải cứu. Hãy thử sức với chế độ Luyện đề tốc độ (Mini Sprint)
            để kiểm tra phản xạ thật của bạn!
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {weakItems.map((item) => {
            const cat = CATEGORY_META[item.category];
            const retr = Math.round(getRetrievability(item.fsrs) * 100);

            return (
              <div
                key={item.id}
                className="paper-card flex flex-col justify-between rounded-2xl border-rose-200/70 p-4 dark:border-rose-900/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <HanziText
                          text={item.hanzi}
                          showToneColors={settings.showToneColors}
                          className="text-2xl font-bold"
                        />
                        <span className="text-xs text-stone-500">{item.pinyin}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-stone-800 dark:text-stone-200">
                        {item.meaning}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakChinese(item.hanzi, settings.ttsRate)}
                      className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-[#C83E37] dark:hover:bg-stone-800"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>

                  {item.commonMistakeVI && (
                    <p className="mt-2 rounded-xl bg-rose-50/70 px-3 py-2 text-xs text-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
                      {item.commonMistakeVI}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 text-[11px] dark:border-stone-800">
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-md px-2 py-0.5 font-bold text-white"
                      style={{ backgroundColor: cat.color }}
                    >
                      {cat.shortLabel}
                    </span>
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      Quên: {item.fsrs.lapses} lần
                    </span>
                    <span className="text-stone-500">· Độ bền: {retr}%</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void flagItemForRescue(item.id, false)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Đã nhớ vững
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
