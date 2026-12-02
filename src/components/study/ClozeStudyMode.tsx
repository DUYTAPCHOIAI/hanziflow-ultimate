import { CheckCircle2, HelpCircle, Volume2, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  diffChineseStrings,
  generateClozeForItem,
  getAutoPinyin,
  type DiffResult,
} from '../../lib/chineseUtils';
import { speakChinese } from '../../lib/speech';
import type { MascotMood } from '../../lib/mascotUtils';
import type { AppSettings, FSRSRating, StudyItem } from '../../types/schema';
import { FSRSRatingBar } from '../shared/FSRSRatingBar';
import { HanziText } from '../shared/HanziText';

interface ClozeStudyModeProps {
  item: StudyItem;
  settings: AppSettings;
  onRate: (rating: FSRSRating) => void;
  onMascotReact?: (mood: MascotMood, customMessage?: string) => void;
}

export function ClozeStudyMode({
  item,
  settings,
  onRate,
  onMascotReact,
}: ClozeStudyModeProps) {
  const cloze = useMemo(() => generateClozeForItem(item), [item]);
  const [answerInput, setAnswerInput] = useState('');
  const [showPinyinHint, setShowPinyinHint] = useState(false);
  const [result, setResult] = useState<DiffResult | null>(null);

  if (!cloze) {
    return (
      <div className="paper-card mx-auto max-w-2xl rounded-3xl p-8 text-center text-sm text-stone-500">
        Thẻ này chưa có câu ví dụ phù hợp để tạo bài điền khuyết.
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const diff = diffChineseStrings(cloze.answer, answerInput);
    setResult(diff);
    speakChinese(item.exampleCN, settings.ttsRate);
    if (diff.isExact) {
      onMascotReact?.('happy', 'Điền chuẩn không cần chỉnh! Quá đỉnh luôn!');
    } else {
      onMascotReact?.('sad', 'Huhu hơi lệch xíu, xem chữ đỏ/xanh rồi nhớ kỹ nha!');
    }
  };

  return (
    <div className="paper-card animate-card-in mx-auto w-full max-w-3xl rounded-3xl p-5 sm:p-8">
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="rounded-lg bg-amber-100 px-2.5 py-1 font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
          {cloze.hintType}
        </span>
        <button
          type="button"
          onClick={() => setShowPinyinHint((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-900 dark:hover:text-stone-200"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          {showPinyinHint ? `Pinyin gợi ý: ${getAutoPinyin(cloze.answer)}` : 'Xem gợi ý Pinyin'}
        </button>
      </div>

      {/* Masked Sentence */}
      <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-6 text-center dark:border-stone-800 dark:bg-stone-900/50">
        <p className="font-hanzi text-2xl leading-relaxed font-medium text-stone-900 sm:text-3xl dark:text-stone-100">
          <HanziText text={cloze.beforeBlank} showToneColors={settings.showToneColors} />
          <span className="mx-1.5 inline-block min-w-[4.5rem] rounded-xl border-2 border-dashed border-[#C83E37] bg-white px-3 py-0.5 text-[#C83E37] dark:bg-stone-900 dark:text-rose-400">
            {result ? cloze.answer : '＿'.repeat(Math.max(2, Array.from(cloze.answer).length))}
          </span>
          <HanziText text={cloze.afterBlank} showToneColors={settings.showToneColors} />
        </p>

        <p className="mt-4 text-sm text-stone-600 dark:text-stone-300">{item.exampleVI}</p>
        <p className="mt-1 text-xs font-medium text-stone-500 dark:text-stone-400">
          Gợi ý từ mục tiêu: {cloze.hintText}
        </p>
      </div>

      {/* Input Form */}
      {!result ? (
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            autoFocus
            value={answerInput}
            onChange={(e) => setAnswerInput(e.target.value)}
            placeholder="Nhập chữ Hán còn thiếu..."
            className="font-hanzi flex-1 rounded-2xl border border-stone-300 bg-white px-4 py-3 text-lg text-stone-900 focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          />
          <button
            type="submit"
            className="rounded-2xl bg-[#C83E37] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#A82C25]"
          >
            Kiểm tra (Enter)
          </button>
        </form>
      ) : (
        <div className="animate-card-in mt-6 space-y-5">
          {/* Diff Feedback Card */}
          <div
            className={`rounded-2xl border p-4 ${
              result.isExact
                ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/30'
                : 'border-rose-200 bg-rose-50/70 dark:border-rose-900/50 dark:bg-rose-950/30'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                {result.isExact ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-800 dark:text-emerald-300">
                      Chính xác tuyệt đối!
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                    <span className="text-rose-800 dark:text-rose-300">
                      Chưa khớp hoàn toàn ({result.accuracy}%)
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => speakChinese(item.exampleCN, settings.ttsRate)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 hover:text-stone-900 dark:text-stone-300"
              >
                <Volume2 className="h-4 w-4" /> Nghe câu
              </button>
            </div>

            {!result.isExact && (
              <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                <div>
                  <span className="text-xs text-stone-500">So khớp: </span>
                  <span className="font-hanzi inline-flex gap-0.5 text-lg">
                    {result.segments.map((seg, i) => (
                      <span
                        key={i}
                        className={
                          seg.status === 'correct'
                            ? 'rounded bg-emerald-200/80 px-1 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200'
                            : seg.status === 'missing'
                              ? 'rounded border border-dashed border-amber-500 px-1 text-amber-800 dark:text-amber-300'
                              : 'rounded bg-rose-200 px-1 text-rose-800 line-through dark:bg-rose-900/60 dark:text-rose-200'
                        }
                      >
                        {seg.char}
                      </span>
                    ))}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-stone-500">Đáp án chuẩn: </span>
                  <strong className="font-hanzi text-lg text-stone-900 dark:text-stone-100">
                    {cloze.answer}
                  </strong>{' '}
                  <span className="text-xs text-stone-500">({getAutoPinyin(cloze.answer)})</span>
                </div>
              </div>
            )}

            {item.commonMistakeVI && (
              <p className="mt-2.5 border-t border-black/5 pt-2 text-xs text-stone-700 dark:border-white/10 dark:text-stone-300">
                <strong>Lưu ý:</strong> {item.commonMistakeVI}
              </p>
            )}
          </div>

          <FSRSRatingBar
            fsrs={item.fsrs}
            targetRetention={settings.targetRetention}
            onRate={onRate}
          />
        </div>
      )}
    </div>
  );
}
