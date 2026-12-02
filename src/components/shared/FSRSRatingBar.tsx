import { useMemo } from 'react';
import { previewIntervals } from '../../lib/fsrsEngine';
import type { FSRSCardData, FSRSRating } from '../../types/schema';

interface FSRSRatingBarProps {
  fsrs: FSRSCardData;
  targetRetention: number;
  onRate: (rating: FSRSRating) => void;
  disabled?: boolean;
}

const BUTTON_STYLES: Record<
  FSRSRating,
  { border: string; bg: string; text: string; keyHint: string }
> = {
  1: {
    border: 'border-rose-200 hover:border-rose-400 dark:border-rose-900/60 dark:hover:border-rose-700',
    bg: 'bg-rose-50/70 hover:bg-rose-100/80 dark:bg-rose-950/30 dark:hover:bg-rose-950/60',
    text: 'text-rose-700 dark:text-rose-300',
    keyHint: '1',
  },
  2: {
    border: 'border-amber-200 hover:border-amber-400 dark:border-amber-900/60 dark:hover:border-amber-700',
    bg: 'bg-amber-50/70 hover:bg-amber-100/80 dark:bg-amber-950/30 dark:hover:bg-amber-950/60',
    text: 'text-amber-800 dark:text-amber-300',
    keyHint: '2',
  },
  3: {
    border: 'border-emerald-200 hover:border-emerald-400 dark:border-emerald-900/60 dark:hover:border-emerald-700',
    bg: 'bg-emerald-50/70 hover:bg-emerald-100/80 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/60',
    text: 'text-emerald-800 dark:text-emerald-300',
    keyHint: '3',
  },
  4: {
    border: 'border-sky-200 hover:border-sky-400 dark:border-sky-900/60 dark:hover:border-sky-700',
    bg: 'bg-sky-50/70 hover:bg-sky-100/80 dark:bg-sky-950/30 dark:hover:bg-sky-950/60',
    text: 'text-sky-800 dark:text-sky-300',
    keyHint: '4',
  },
};

export function FSRSRatingBar({
  fsrs,
  targetRetention,
  onRate,
  disabled = false,
}: FSRSRatingBarProps) {
  const previews = useMemo(
    () => previewIntervals(fsrs, targetRetention),
    [fsrs, targetRetention],
  );

  const ratings: FSRSRating[] = [1, 2, 3, 4];

  return (
    <div className="space-y-2">
      <p className="text-center text-xs font-medium text-stone-500 dark:text-stone-400">
        Đánh giá mức độ ghi nhớ (FSRS-5 tự động tính lịch ôn tối ưu · Phím <kbd className="rounded bg-stone-200/80 px-1.5 py-0.5 font-mono text-[10px] dark:bg-stone-800">1–4</kbd>)
      </p>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {ratings.map((r) => {
          const preview = previews[r];
          const style = BUTTON_STYLES[r];
          return (
            <button
              key={r}
              type="button"
              disabled={disabled}
              onClick={() => onRate(r)}
              className={`group relative flex flex-col items-center justify-center rounded-xl border px-3 py-2.5 transition active:scale-[0.98] disabled:opacity-50 ${style.border} ${style.bg}`}
            >
              <span className="absolute top-1.5 right-2 hidden font-mono text-[10px] font-semibold opacity-50 sm:inline">
                {style.keyHint}
              </span>
              <span className={`text-sm font-bold ${style.text}`}>{preview.label}</span>
              <span className="mt-0.5 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                {preview.intervalText}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
