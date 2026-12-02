import { BookOpenCheck, Eye, EyeOff, Keyboard, Palette, Volume2 } from 'lucide-react';
import { useState } from 'react';
import type { AppSettings } from '../../types/schema';

interface GlobalStudyToolbarProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<Omit<AppSettings, 'id'>>) => void;
  onReplayAudio?: () => void;
}

const RATES: Array<0.6 | 0.7 | 0.85 | 1.0> = [0.6, 0.7, 0.85, 1.0];

export function GlobalStudyToolbar({
  settings,
  onUpdateSettings,
  onReplayAudio,
}: GlobalStudyToolbarProps) {
  const [showShortcuts, setShowShortcuts] = useState(false);

  return (
    <div className="paper-card relative flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Toggle Pinyin */}
        <button
          type="button"
          onClick={() => onUpdateSettings({ showPinyin: !settings.showPinyin })}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
            settings.showPinyin
              ? 'border-[#C83E37]/30 bg-rose-50 text-[#C83E37] dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
              : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800/60 dark:text-stone-300'
          }`}
          title="Ẩn/Hiện Pinyin (Phím tắt: P)"
        >
          {settings.showPinyin ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          <span>Pinyin</span>
          <kbd className="hidden rounded bg-black/5 px-1 font-mono text-[10px] sm:inline dark:bg-white/10">P</kbd>
        </button>

        {/* Toggle Tone Colors */}
        <button
          type="button"
          onClick={() => onUpdateSettings({ showToneColors: !settings.showToneColors })}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
            settings.showToneColors
              ? 'border-emerald-300/60 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800/60 dark:text-stone-300'
          }`}
          title="Màu hóa thanh điệu (Phím tắt: T)"
        >
          <Palette className="h-3.5 w-3.5" />
          <span>Thanh điệu</span>
          <kbd className="hidden rounded bg-black/5 px-1 font-mono text-[10px] sm:inline dark:bg-white/10">T</kbd>
        </button>

        {/* Toggle Han-Viet */}
        <button
          type="button"
          onClick={() => onUpdateSettings({ showHanViet: !settings.showHanViet })}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
            settings.showHanViet
              ? 'border-amber-300/60 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
              : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800/60 dark:text-stone-300'
          }`}
          title="Ẩn/Hiện âm Hán-Việt"
        >
          <BookOpenCheck className="h-3.5 w-3.5" />
          <span>Hán-Việt</span>
        </button>
      </div>

      {/* Right controls: TTS speed + Replay + Shortcuts */}
      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50 p-0.5 dark:border-stone-700 dark:bg-stone-800/60">
          {RATES.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => onUpdateSettings({ ttsRate: rate })}
              className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                settings.ttsRate === rate
                  ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-700 dark:text-stone-100'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
              title={`Tốc độ đọc ${rate}x`}
            >
              {rate}x
            </button>
          ))}
        </div>

        {onReplayAudio && (
          <button
            type="button"
            onClick={onReplayAudio}
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            title="Phát lại âm thanh (Phím tắt: R)"
          >
            <Volume2 className="h-3.5 w-3.5 text-[#C83E37] dark:text-rose-400" />
            <span className="hidden sm:inline">Đọc</span>
            <kbd className="hidden rounded bg-black/5 px-1 font-mono text-[10px] sm:inline dark:bg-white/10">R</kbd>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowShortcuts((s) => !s)}
          className="rounded-xl border border-stone-200 p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 dark:border-stone-700 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          title="Xem phím tắt học tập"
        >
          <Keyboard className="h-4 w-4" />
        </button>
      </div>

      {/* Tone Legend + Keyboard Shortcuts Popover */}
      {showShortcuts && (
        <div className="paper-card animate-card-in absolute top-full right-0 z-30 mt-2 w-72 rounded-2xl p-4 text-xs shadow-lg">
          <p className="mb-2 font-bold text-stone-900 dark:text-stone-100">Phím tắt học nhanh</p>
          <ul className="space-y-1.5 text-stone-600 dark:text-stone-300">
            <li className="flex justify-between">
              <span>Lật thẻ / Hiện đáp án</span>
              <kbd className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] dark:bg-stone-800">Space</kbd>
            </li>
            <li className="flex justify-between">
              <span>Chấm FSRS (Quên → Dễ)</span>
              <kbd className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] dark:bg-stone-800">1 – 4</kbd>
            </li>
            <li className="flex justify-between">
              <span>Nghe lại phát âm TTS</span>
              <kbd className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] dark:bg-stone-800">R</kbd>
            </li>
            <li className="flex justify-between">
              <span>Ẩn / Hiện Pinyin</span>
              <kbd className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] dark:bg-stone-800">P</kbd>
            </li>
            <li className="flex justify-between">
              <span>Bật / Tắt màu thanh điệu</span>
              <kbd className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] dark:bg-stone-800">T</kbd>
            </li>
            <li className="flex justify-between">
              <span>Mở luyện viết HanziWriter</span>
              <kbd className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] dark:bg-stone-800">W</kbd>
            </li>
          </ul>
          <div className="mt-3 border-t border-stone-200 pt-2.5 dark:border-stone-800">
            <p className="mb-1.5 font-bold text-stone-900 dark:text-stone-100">Quy ước màu Thanh điệu</p>
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="tone-1">Thanh 1 (ā)</span>
              <span className="tone-2">Thanh 2 (á)</span>
              <span className="tone-3">Thanh 3 (ǎ)</span>
              <span className="tone-4">Thanh 4 (à)</span>
              <span className="tone-0">Thanh nhẹ</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
