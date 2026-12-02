import { AlertTriangle, ArrowLeftRight, Eye, PenTool, Sparkles, Volume2 } from 'lucide-react';
import { speakChinese } from '../../lib/speech';
import { CATEGORY_META, type AppSettings, type FSRSRating, type StudyItem } from '../../types/schema';
import { FSRSRatingBar } from '../shared/FSRSRatingBar';
import { HanziText } from '../shared/HanziText';

interface GrammarConfusableModeProps {
  item: StudyItem;
  settings: AppSettings;
  revealed: boolean;
  onReveal: () => void;
  onRate: (rating: FSRSRating) => void;
  onOpenWriter: (text: string) => void;
}

export function GrammarConfusableMode({
  item,
  settings,
  revealed,
  onReveal,
  onRate,
  onOpenWriter,
}: GrammarConfusableModeProps) {
  const isConfusable = item.type === 'confusable' && Boolean(item.contrastPair);
  const catMeta = CATEGORY_META[item.category];

  return (
    <div className="paper-card animate-card-in mx-auto w-full max-w-3xl rounded-3xl p-5 sm:p-8">
      {/* Header Tags */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="rounded-lg px-2.5 py-1 font-semibold text-white"
            style={{ backgroundColor: catMeta.color }}
          >
            {isConfusable ? 'Từ dễ nhầm' : `Ngữ pháp · ${catMeta.shortLabel}`}
          </span>
          {item.pos && (
            <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 font-bold text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
              {item.pos}
            </span>
          )}
          {item.topic && (
            <span className="rounded-lg border border-teal-200/80 bg-teal-50/70 px-2.5 py-1 font-semibold text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300">
              🏷️ {item.topic}
            </span>
          )}
          <span className="rounded-lg bg-stone-100 px-2.5 py-1 font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
            {item.subTag}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpenWriter(item.hanzi)}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 font-medium text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          <PenTool className="h-3.5 w-3.5" />
          Viết chữ (W)
        </button>
      </div>

      {/* Main Prompt */}
      {isConfusable && item.contrastPair ? (
        <div className="mb-6">
          <p className="mb-3 text-center text-xs font-semibold tracking-wider text-stone-500 uppercase">
            Phân biệt sắc thái cặp từ dễ nhầm
          </p>
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-6">
            <button
              type="button"
              onClick={() => speakChinese(item.hanzi, settings.ttsRate)}
              className="group flex flex-col items-center rounded-2xl border border-stone-200 bg-stone-50/80 px-6 py-4 transition hover:border-[#C83E37]/50 dark:border-stone-700 dark:bg-stone-800/60"
            >
              <HanziText
                text={item.hanzi}
                showToneColors={settings.showToneColors}
                className="text-4xl font-bold"
              />
              {(settings.showPinyin || revealed) && (
                <span className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                  {item.pinyin}
                </span>
              )}
              <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#C83E37] opacity-80 group-hover:opacity-100">
                <Volume2 className="h-3 w-3" /> Nghe
              </span>
            </button>

            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-[#C83E37] dark:bg-rose-950/50 dark:text-rose-400">
              <ArrowLeftRight className="h-5 w-5" />
            </div>

            <button
              type="button"
              onClick={() => speakChinese(item.contrastPair!.partnerHanzi, settings.ttsRate)}
              className="group flex flex-col items-center rounded-2xl border border-stone-200 bg-stone-50/80 px-6 py-4 transition hover:border-teal-500/50 dark:border-stone-700 dark:bg-stone-800/60"
            >
              <HanziText
                text={item.contrastPair.partnerHanzi}
                showToneColors={settings.showToneColors}
                className="text-4xl font-bold"
              />
              {(settings.showPinyin || revealed) && (
                <span className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                  {item.contrastPair.partnerPinyin}
                </span>
              )}
              <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 opacity-80 group-hover:opacity-100 dark:text-teal-400">
                <Volume2 className="h-3 w-3" /> Nghe
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-6 text-center">
          <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase">
            Cấu trúc ngữ pháp cốt lõi
          </p>
          <div className="mb-2">
            <HanziText
              text={item.hanzi}
              showToneColors={settings.showToneColors}
              className="text-3xl font-bold sm:text-4xl"
            />
          </div>
          {(settings.showPinyin || revealed) && (
            <p className="text-sm font-medium text-stone-500 dark:text-stone-400">{item.pinyin}</p>
          )}
          {item.grammarFormula && (
            <div className="mx-auto mt-4 max-w-2xl rounded-2xl border border-sky-200 bg-sky-50/60 px-4 py-3 text-sm font-semibold text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200">
              Công thức: {item.grammarFormula}
            </div>
          )}
        </div>
      )}

      {/* Reveal CTA or Detailed Breakdown */}
      {!revealed ? (
        <div className="mt-6 flex flex-col items-center gap-3">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {isConfusable
              ? 'Hãy tự nhẩm sự khác nhau về từ loại và ngữ cảnh sử dụng của 2 từ này trước khi xem đáp án.'
              : 'Hãy tự đặt nhẩm 1 câu với cấu trúc trên và nhớ lại bẫy lỗi sai thường gặp.'}
          </p>
          <button
            type="button"
            onClick={onReveal}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#C83E37] px-8 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#A82C25]"
          >
            <Eye className="h-4 w-4" />
            Xem phân tích & So sánh (Space)
          </button>
        </div>
      ) : (
        <div className="animate-card-in space-y-5 border-t border-stone-200 pt-6 dark:border-stone-800">
          {isConfusable && item.contrastPair ? (
            <>
              {/* Difference Explanation */}
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 text-sm leading-relaxed text-stone-800 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-stone-200">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-emerald-800 uppercase dark:text-emerald-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Điểm khác biệt cốt lõi
                </p>
                {item.contrastPair.differenceVI}
              </div>

              {/* Side-by-Side Comparison Cards */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900/70">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-hanzi text-xl font-bold text-[#C83E37] dark:text-rose-400">
                      {item.hanzi}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakChinese(item.exampleCN, settings.ttsRate)}
                      className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mb-2 text-xs font-medium text-stone-600 dark:text-stone-400">
                    {item.meaning}
                  </p>
                  <div className="rounded-xl bg-stone-50 p-3 dark:bg-stone-800/70">
                    <p className="text-sm font-medium">
                      <HanziText
                        text={item.exampleCN}
                        showToneColors={settings.showToneColors}
                        showRubyPinyin={settings.showPinyin}
                      />
                    </p>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {item.exampleVI}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900/70">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-hanzi text-xl font-bold text-teal-700 dark:text-teal-400">
                      {item.contrastPair.partnerHanzi}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        speakChinese(item.contrastPair!.contrastExampleCN, settings.ttsRate)
                      }
                      className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mb-2 text-xs font-medium text-stone-600 dark:text-stone-400">
                    Đối chiếu trực tiếp ({item.contrastPair.partnerPinyin})
                  </p>
                  <div className="rounded-xl bg-stone-50 p-3 dark:bg-stone-800/70">
                    <p className="text-sm font-medium">
                      <HanziText
                        text={item.contrastPair.contrastExampleCN}
                        showToneColors={settings.showToneColors}
                        showRubyPinyin={settings.showPinyin}
                      />
                    </p>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {item.contrastPair.contrastExampleVI}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="text-center">
                {settings.showHanViet && item.hanViet && (
                  <p className="text-xs font-bold text-amber-700 uppercase dark:text-amber-400">
                    {item.hanViet}
                  </p>
                )}
                <p className="mt-1 text-xl font-bold text-stone-900 dark:text-stone-100">
                  {item.meaning}
                </p>
              </div>

              {/* Standard Example + Collocation Examples */}
              <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900/60">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-500 uppercase">
                    Ví dụ chuẩn bản xứ
                  </span>
                  <button
                    type="button"
                    onClick={() => speakChinese(item.exampleCN, settings.ttsRate)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C83E37] dark:text-rose-400"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Nghe câu (R)
                  </button>
                </div>
                <p className="text-lg font-medium">
                  <HanziText
                    text={item.exampleCN}
                    showToneColors={settings.showToneColors}
                    showRubyPinyin={settings.showPinyin}
                  />
                </p>
                <p className="text-sm text-stone-600 dark:text-stone-400">{item.exampleVI}</p>

                {item.collocation && (
                  <div className="border-t border-stone-100 pt-2.5 dark:border-stone-800">
                    <span className="text-[11px] font-semibold text-stone-500 uppercase">
                      Mẫu cụm mở rộng:
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {item.collocation.split('/').map((ex, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => speakChinese(ex.trim(), settings.ttsRate)}
                          className="font-hanzi rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-800 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200"
                        >
                          {ex.trim()}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Highlighted Vietnamese Common Mistake Warning Box */}
          {item.commonMistakeVI && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/75 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
              <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold tracking-wide text-rose-800 uppercase dark:text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Bẫy lỗi sai người Việt hay mắc
              </div>
              <p className="text-sm leading-relaxed text-rose-950 dark:text-rose-100">
                {item.commonMistakeVI}
              </p>
            </div>
          )}

          <div className="pt-2">
            <FSRSRatingBar
              fsrs={item.fsrs}
              targetRetention={settings.targetRetention}
              onRate={onRate}
            />
          </div>
        </div>
      )}
    </div>
  );
}
