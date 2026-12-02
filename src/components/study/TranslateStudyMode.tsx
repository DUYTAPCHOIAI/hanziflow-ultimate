import { ArrowLeftRight, CheckCircle2, Eye, Volume2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { diffChineseStrings } from '../../lib/chineseUtils';
import { speakChinese } from '../../lib/speech';
import type { AppSettings, FSRSRating, StudyItem } from '../../types/schema';
import { FSRSRatingBar } from '../shared/FSRSRatingBar';
import { HanziText } from '../shared/HanziText';

interface TranslateStudyModeProps {
  item: StudyItem;
  cardIndex: number;
  settings: AppSettings;
  revealed: boolean;
  onReveal: () => void;
  onRate: (rating: FSRSRating) => void;
}

export function TranslateStudyMode({
  item,
  cardIndex,
  settings,
  revealed,
  onReveal,
  onRate,
}: TranslateStudyModeProps) {
  const [directionMode, setDirectionMode] = useState<'alternate' | 'cn2vi' | 'vi2cn'>('alternate');
  const [userInput, setUserInput] = useState('');

  const effectiveDirection: 'cn2vi' | 'vi2cn' =
    directionMode === 'alternate'
      ? cardIndex % 2 === 0
        ? 'cn2vi'
        : 'vi2cn'
      : directionMode;

  const sourceCN = item.exampleCN || item.hanzi;
  const sourceVI = item.exampleVI || item.meaning;

  const cnDiff = useMemo(() => {
    if (!revealed || effectiveDirection !== 'vi2cn' || !userInput.trim()) return null;
    return diffChineseStrings(sourceCN, userInput);
  }, [revealed, effectiveDirection, userInput, sourceCN]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onReveal();
    speakChinese(sourceCN, settings.ttsRate);
  };

  return (
    <div className="paper-card animate-card-in mx-auto w-full max-w-3xl rounded-3xl p-5 sm:p-8">
      {/* Direction Controls */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-200">
          <ArrowLeftRight className="h-4 w-4 text-[#C83E37]" />
          <span>
            {effectiveDirection === 'cn2vi'
              ? 'Dịch Trung → Việt (Hiểu sâu)'
              : 'Dịch Việt → Trung (Phản xạ chủ động)'}
          </span>
        </div>

        <div className="flex rounded-xl bg-stone-100 p-0.5 text-[11px] font-semibold dark:bg-stone-800">
          {(
            [
              ['alternate', 'Luân phiên'],
              ['cn2vi', 'Trung → Việt'],
              ['vi2cn', 'Việt → Trung'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setDirectionMode(key)}
              className={`rounded-lg px-2.5 py-1 transition ${
                directionMode === key
                  ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-700 dark:text-stone-100'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt Card */}
      <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-6 dark:border-stone-800 dark:bg-stone-900/50">
        {effectiveDirection === 'cn2vi' ? (
          <div className="space-y-2 text-center">
            <p className="text-2xl leading-relaxed font-medium text-stone-900 sm:text-3xl dark:text-stone-100">
              <HanziText
                text={sourceCN}
                showToneColors={settings.showToneColors}
                showRubyPinyin={settings.showPinyin}
              />
            </p>
            <button
              type="button"
              onClick={() => speakChinese(sourceCN, settings.ttsRate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-2xs transition hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-200"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#C83E37]" />
              Nghe câu gốc (R)
            </button>
          </div>
        ) : (
          <div className="space-y-2 text-center">
            <p className="text-xs font-bold tracking-wider text-stone-400 uppercase">
              Hãy dịch sang tiếng Trung tự nhiên
            </p>
            <p className="text-xl leading-relaxed font-bold text-stone-900 sm:text-2xl dark:text-stone-100">
              {sourceVI}
            </p>
            <p className="text-xs text-stone-500">
              Gợi ý từ khóa trọng tâm:{' '}
              <span className="font-semibold text-stone-700 dark:text-stone-300">
                {item.meaning}
              </span>
              {settings.showHanViet && item.hanViet ? ` (Hán-Việt: ${item.hanViet})` : ''}
            </p>
          </div>
        )}
      </div>

      {/* Typing Box */}
      <form onSubmit={handleFormSubmit} className="mt-5 space-y-3">
        <textarea
          rows={3}
          value={userInput}
          onChange={(e) => setUserInput(e.target.value)}
          disabled={revealed}
          placeholder={
            effectiveDirection === 'cn2vi'
              ? 'Gõ bản dịch tiếng Việt của bạn vào đây để đối chiếu...'
              : 'Gõ bản dịch tiếng Trung của bạn vào đây...'
          }
          className={`w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 focus:border-[#C83E37] focus:outline-none disabled:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:disabled:bg-stone-900/60 ${
            effectiveDirection === 'vi2cn' ? 'font-hanzi text-lg' : ''
          }`}
        />

        {!revealed && (
          <div className="flex justify-center">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#C83E37] px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#A82C25]"
            >
              <Eye className="h-4 w-4" />
              Đối chiếu đáp án (Space)
            </button>
          </div>
        )}
      </form>

      {/* Side-by-side Comparison + FSRS Rating */}
      {revealed && (
        <div className="animate-card-in mt-6 space-y-5 border-t border-stone-200 pt-5 dark:border-stone-800">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 dark:border-stone-700 dark:bg-stone-800/50">
              <p className="mb-1.5 text-xs font-bold text-stone-500 uppercase">Bản dịch của bạn</p>
              <p
                className={`text-sm leading-relaxed text-stone-800 dark:text-stone-200 ${
                  effectiveDirection === 'vi2cn' ? 'font-hanzi text-lg' : ''
                }`}
              >
                {userInput.trim() || <span className="italic opacity-60">(Không nhập)</span>}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/25">
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-xs font-bold text-emerald-800 uppercase dark:text-emerald-300">
                  Đáp án chuẩn
                </p>
                <button
                  type="button"
                  onClick={() => speakChinese(sourceCN, settings.ttsRate)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  <Volume2 className="h-3.5 w-3.5" /> Nghe
                </button>
              </div>
              {effectiveDirection === 'cn2vi' ? (
                <p className="text-sm leading-relaxed font-semibold text-stone-900 dark:text-stone-100">
                  {sourceVI}
                </p>
              ) : (
                <p className="text-lg leading-relaxed font-medium text-stone-900 dark:text-stone-100">
                  <HanziText
                    text={sourceCN}
                    showToneColors={settings.showToneColors}
                    showRubyPinyin={settings.showPinyin}
                  />
                </p>
              )}
              <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
                Từ khóa: <strong className="font-hanzi">{item.hanzi}</strong> ({item.pinyin}) —{' '}
                {item.meaning}
              </p>
            </div>
          </div>

          {/* Character Diff when translating VI -> CN */}
          {cnDiff && (
            <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-bold text-stone-500 uppercase">So khớp từng chữ Hán</span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Khớp {cnDiff.accuracy}%
                </span>
              </div>
              <div className="font-hanzi flex flex-wrap gap-1 text-lg">
                {cnDiff.segments.map((seg, i) => (
                  <span
                    key={i}
                    className={
                      seg.status === 'correct'
                        ? 'rounded bg-emerald-100 px-1 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : seg.status === 'missing'
                          ? 'rounded border border-dashed border-amber-400 px-1 text-amber-800 dark:text-amber-300'
                          : 'rounded bg-rose-100 px-1 text-rose-700 line-through dark:bg-rose-950/60 dark:text-rose-300'
                    }
                  >
                    {seg.char}
                  </span>
                ))}
              </div>
            </div>
          )}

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
