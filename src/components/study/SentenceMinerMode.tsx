import { BookOpenText, CheckCircle2, Headphones, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { diffChineseStrings, type DiffResult } from '../../lib/chineseUtils';
import { speakChinese } from '../../lib/speech';
import type { MascotMood } from '../../lib/mascotUtils';
import type { AppSettings, FSRSRating, StudyItem } from '../../types/schema';
import { ClickableChineseSentence } from '../shared/ClickableChineseSentence';
import { FSRSRatingBar } from '../shared/FSRSRatingBar';
import { HanziText } from '../shared/HanziText';

interface SentenceMinerModeProps {
  item: StudyItem;
  allItems: StudyItem[];
  settings: AppSettings;
  onRate: (rating: FSRSRating) => void;
  onNextWithoutRate: () => void;
  onMascotReact?: (mood: MascotMood, customMessage?: string) => void;
}

export function SentenceMinerMode({
  item,
  allItems,
  settings,
  onRate,
  onMascotReact,
}: SentenceMinerModeProps) {
  const [subMode, setSubMode] = useState<'reader' | 'dictation'>('reader');

  // Dictation state
  const [dictationInput, setDictationInput] = useState('');
  const [dictationResult, setDictationResult] = useState<DiffResult | null>(null);
  const [showHintVI, setShowHintVI] = useState(true);

  const sentence = item.exampleCN || item.hanzi;

  const handleGradeDictation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dictationInput.trim()) return;
    const res = diffChineseStrings(sentence, dictationInput);
    setDictationResult(res);
    if (res.accuracy >= 85) {
      onMascotReact?.('happy', `Nghe chép chuẩn ${res.accuracy}%! Tai nghe quá xịn!`);
    } else {
      onMascotReact?.('sad', 'Huhu hơi nhầm vài chữ, bấm tốc độ 0.6x nghe lại nhé!');
    }
  };

  return (
    <div className="paper-card animate-card-in mx-auto w-full max-w-3xl rounded-3xl p-5 sm:p-8">
      {/* Sub-mode Switcher */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-stone-100 p-1 dark:bg-stone-800/80">
          <button
            type="button"
            onClick={() => setSubMode('reader')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              subMode === 'reader'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-900 dark:text-stone-100'
                : 'text-stone-500 hover:text-stone-800 dark:text-stone-400'
            }`}
          >
            <BookOpenText className="h-3.5 w-3.5 text-[#C83E37]" />
            Đọc hiểu i+1 & Đào từ (1-Click)
          </button>
          <button
            type="button"
            onClick={() => setSubMode('dictation')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              subMode === 'dictation'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-900 dark:text-stone-100'
                : 'text-stone-500 hover:text-stone-800 dark:text-stone-400'
            }`}
          >
            <Headphones className="h-3.5 w-3.5 text-sky-600" />
            Nghe chép chính tả
          </button>
        </div>

        <button
          type="button"
          onClick={() => speakChinese(sentence, settings.ttsRate)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-bold text-[#C83E37] transition hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300"
        >
          <Volume2 className="h-4 w-4" />
          Nghe cả câu ({settings.ttsRate}x)
        </button>
      </div>

      {subMode === 'reader' ? (
        <div className="space-y-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Bấm trực tiếp vào từng cụm từ tiếng Trung bên dưới (tách tự động bằng{' '}
            <code className="rounded bg-stone-100 px-1 py-0.5 text-[11px] dark:bg-stone-800">
              Intl.Segmenter
            </code>
            ) để nghe phát âm, tra nghĩa và lưu 1 chạm vào kho FSRS:
          </p>

          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-5 dark:border-stone-800 dark:bg-stone-900/50">
            <ClickableChineseSentence
              key={item.id}
              sentence={sentence}
              translationVI={item.exampleVI}
              category={item.category}
              allItems={allItems}
              settings={settings}
              size="lg"
            />

            <p className="mt-4 border-t border-stone-200/80 pt-3 text-sm text-stone-600 dark:border-stone-800 dark:text-stone-300">
              {item.exampleVI}
            </p>
          </div>

          <div className="pt-2">
            <FSRSRatingBar
              fsrs={item.fsrs}
              targetRetention={settings.targetRetention}
              onRate={onRate}
            />
          </div>
        </div>
      ) : (
        /* ==================== AUDIO DICTATION MODE ==================== */
        <div className="space-y-5">
          <div className="flex flex-col items-center rounded-2xl border border-stone-200 bg-stone-50/80 p-6 text-center dark:border-stone-800 dark:bg-stone-900/50">
            <button
              type="button"
              onClick={() => speakChinese(sentence, settings.ttsRate)}
              className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-full bg-[#C83E37] text-white shadow-md transition hover:scale-105 hover:bg-[#A82C25] active:scale-95"
              title="Phát âm câu nghe chép (R)"
            >
              <Volume2 className="h-7 w-7" />
            </button>
            <p className="mt-3 text-sm font-bold text-stone-800 dark:text-stone-200">
              Nghe kỹ và chép lại toàn bộ câu tiếng Trung bạn nghe được
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Tốc độ hiện tại: <strong>{settings.ttsRate}x</strong> · Nhấn{' '}
              <kbd className="rounded bg-stone-200 px-1 font-mono dark:bg-stone-800">R</kbd> để
              nghe lại
            </p>

            <button
              type="button"
              onClick={() => setShowHintVI((v) => !v)}
              className="mt-3 cursor-pointer text-xs font-semibold text-sky-700 underline-offset-2 hover:underline dark:text-sky-400"
            >
              {showHintVI ? 'Ẩn gợi ý nghĩa tiếng Việt' : 'Hiện gợi ý nghĩa tiếng Việt'}
            </button>
            {showHintVI && (
              <p className="mt-2 max-w-xl rounded-xl bg-white px-4 py-2 text-xs text-stone-600 shadow-2xs dark:bg-stone-800 dark:text-stone-300">
                Nghĩa gợi ý: {item.exampleVI}
              </p>
            )}
          </div>

          <form onSubmit={handleGradeDictation} className="space-y-3">
            <textarea
              rows={2}
              value={dictationInput}
              onChange={(e) => setDictationInput(e.target.value)}
              placeholder="Gõ chữ Hán bạn nghe được tại đây... (bỏ qua dấu câu toàn/bán giác)"
              className="font-hanzi w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-lg text-stone-900 focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={!dictationInput.trim()}
                className="cursor-pointer rounded-xl bg-[#C83E37] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#A82C25] disabled:opacity-45"
              >
                Chấm điểm từng chữ Hán
              </button>
            </div>
          </form>

          {dictationResult && (
            <div className="animate-card-in space-y-4 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-500 uppercase">
                  So khớp ký tự (Character Diff)
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                    dictationResult.accuracy >= 90
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : dictationResult.accuracy >= 60
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Chính xác {dictationResult.accuracy}%
                </span>
              </div>

              <div className="font-hanzi flex flex-wrap gap-1 text-xl leading-relaxed">
                {dictationResult.segments.map((seg, i) => (
                  <span
                    key={i}
                    className={
                      seg.status === 'correct'
                        ? 'rounded bg-emerald-100/90 px-1 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : seg.status === 'missing'
                          ? 'rounded border border-dashed border-amber-400 bg-amber-50 px-1 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                          : 'rounded bg-rose-100 px-1 text-rose-700 line-through dark:bg-rose-950/60 dark:text-rose-300'
                    }
                  >
                    {seg.char}
                  </span>
                ))}
              </div>

              <div className="rounded-xl bg-stone-50 p-3 text-sm dark:bg-stone-800/70">
                <p className="text-xs font-semibold text-stone-500">Đáp án chuẩn:</p>
                <p className="mt-1 text-base font-medium">
                  <HanziText
                    text={sentence}
                    showToneColors={settings.showToneColors}
                    showRubyPinyin={settings.showPinyin}
                  />
                </p>
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{item.exampleVI}</p>
              </div>

              <FSRSRatingBar
                fsrs={item.fsrs}
                targetRetention={settings.targetRetention}
                onRate={onRate}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
