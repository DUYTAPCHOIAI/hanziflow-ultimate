import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  Mic,
  MicOff,
  PenTool,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { diffChineseStrings, type DiffResult } from '../../lib/chineseUtils';
import { getRetrievability, getStateLabelVI } from '../../lib/fsrsEngine';
import {
  isSpeechRecognitionSupported,
  speakChinese,
  startChineseRecognition,
  type RecognitionHandle,
} from '../../lib/speech';
import { CATEGORY_META, type AppSettings, type FSRSRating, type StudyItem } from '../../types/schema';
import { ClickableChineseSentence } from '../shared/ClickableChineseSentence';
import { FSRSRatingBar } from '../shared/FSRSRatingBar';
import { HanziText } from '../shared/HanziText';

interface VocabStudyModeProps {
  item: StudyItem;
  allItems: StudyItem[];
  settings: AppSettings;
  revealed: boolean;
  onReveal: () => void;
  onRate: (rating: FSRSRating) => void;
  onOpenWriter: (text: string) => void;
}

export function VocabStudyMode({
  item,
  allItems,
  settings,
  revealed,
  onReveal,
  onRate,
  onOpenWriter,
}: VocabStudyModeProps) {
  const [isListening, setIsListening] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [speechDiff, setSpeechDiff] = useState<DiffResult | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [micTarget, setMicTarget] = useState<'word' | 'sentence'>('word');
  const recRef = useRef<RecognitionHandle | null>(null);

  // Stop active SpeechRecognition cleanly on unmount
  useEffect(() => {
    return () => {
      recRef.current?.stop();
      recRef.current = null;
    };
  }, []);

  const targetPhrase = micTarget === 'word' ? item.hanzi : item.exampleCN;

  const handleToggleMic = () => {
    if (isListening) {
      recRef.current?.stop();
      setIsListening(false);
      return;
    }
    setMicError(null);
    setSpokenText('');
    setSpeechDiff(null);
    setIsListening(true);

    const handle = startChineseRecognition({
      onInterim: (txt) => setSpokenText(txt),
      onFinal: (txt) => {
        setSpokenText(txt);
        setSpeechDiff(diffChineseStrings(targetPhrase, txt));
      },
      onError: (msg) => {
        setMicError(msg);
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
    recRef.current = handle;
  };

  const catMeta = CATEGORY_META[item.category];
  const retrievability = Math.round(getRetrievability(item.fsrs) * 100);

  return (
    <div className="paper-card animate-card-in mx-auto w-full max-w-3xl rounded-3xl p-5 sm:p-8">
      {/* Meta Row */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="rounded-lg px-2.5 py-1 font-semibold text-white"
            style={{ backgroundColor: catMeta.color }}
          >
            {catMeta.shortLabel}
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
          {item.nuanceTag && (
            <span className="rounded-lg border border-stone-200 px-2 py-0.5 font-medium text-stone-500 dark:border-stone-700 dark:text-stone-400">
              {item.nuanceTag}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium text-stone-500 dark:text-stone-400">
          <span>{getStateLabelVI(item.fsrs.state)}</span>
          {item.fsrs.reps > 0 && (
            <>
              <span>·</span>
              <span>Độ bền nhớ: {retrievability}%</span>
            </>
          )}
        </div>
      </div>

      {/* Front Focus Area */}
      <div className="flex flex-col items-center text-center">
        <div className="mb-2">
          <HanziText
            text={item.hanzi}
            showToneColors={settings.showToneColors}
            showRubyPinyin={settings.showPinyin}
            className="text-5xl font-bold tracking-wide sm:text-6xl"
          />
        </div>

        {(settings.showPinyin || revealed) && (
          <p className="mt-1 text-lg font-medium tracking-wide text-stone-500 dark:text-stone-400">
            {item.pinyin}
          </p>
        )}

        {/* Quick Action Buttons on Front */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => speakChinese(item.hanzi, settings.ttsRate)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            <Volume2 className="h-4 w-4 text-[#C83E37] dark:text-rose-400" />
            Nghe phát âm (R)
          </button>

          <button
            type="button"
            onClick={() => onOpenWriter(item.hanzi)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            <PenTool className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Viết nét (W)
          </button>
        </div>

        {/* Radical Hint visible on Front */}
        {item.radicalBreakdown && (
          <div className="mt-5 max-w-xl rounded-xl border border-stone-200/80 bg-stone-50/70 px-4 py-2.5 text-left text-xs text-stone-600 dark:border-stone-800 dark:bg-stone-900/50 dark:text-stone-300">
            <span className="font-semibold text-stone-800 dark:text-stone-200">
              Chiết tự bộ thủ:{' '}
            </span>
            {item.radicalBreakdown}
          </div>
        )}
      </div>

      {/* Reveal Button OR Back Content */}
      {!revealed ? (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={onReveal}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#C83E37] px-8 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#A82C25] active:scale-[0.98]"
          >
            <Eye className="h-4 w-4" />
            Hiện đáp án & Chi tiết
            <kbd className="ml-1 rounded bg-white/20 px-1.5 py-0.5 font-mono text-[11px]">
              Space
            </kbd>
          </button>
        </div>
      ) : (
        <div className="animate-card-in mt-7 space-y-5 border-t border-stone-200 pt-6 dark:border-stone-800">
          {/* Meaning & Han-Viet */}
          <div className="text-center">
            {settings.showHanViet && item.hanViet && (
              <p className="mb-1 text-xs font-bold tracking-wider text-amber-700 uppercase dark:text-amber-400">
                Hán-Việt: {item.hanViet}
              </p>
            )}
            <p className="text-2xl font-bold text-stone-900 dark:text-stone-100">
              {item.meaning}
            </p>
          </div>

          {/* Idiom extra notes if present */}
          {(item.literalMeaning || item.figurativeMeaning || item.grammarRole) && (
            <div className="grid gap-2.5 rounded-2xl border border-amber-200/70 bg-amber-50/50 p-4 text-xs dark:border-amber-900/40 dark:bg-amber-950/20">
              {item.literalMeaning && (
                <p className="text-stone-700 dark:text-stone-300">
                  <strong className="text-amber-900 dark:text-amber-300">Nghĩa đen:</strong>{' '}
                  {item.literalMeaning}
                </p>
              )}
              {item.figurativeMeaning && (
                <p className="text-stone-700 dark:text-stone-300">
                  <strong className="text-amber-900 dark:text-amber-300">Nghĩa bóng:</strong>{' '}
                  {item.figurativeMeaning}
                </p>
              )}
              {item.grammarRole && (
                <p className="text-stone-700 dark:text-stone-300">
                  <strong className="text-amber-900 dark:text-amber-300">Vai trò ngữ pháp:</strong>{' '}
                  {item.grammarRole}
                </p>
              )}
            </div>
          )}

          {/* Collocation (Chunking) */}
          {item.collocation && (
            <div className="rounded-2xl bg-stone-50 p-4 dark:bg-stone-800/50">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-500 uppercase dark:text-stone-400">
                <Sparkles className="h-3.5 w-3.5 text-[#C83E37]" />
                Cụm từ cố định (Chunking)
              </div>
              <div className="flex flex-wrap gap-2">
                {item.collocation.split('/').map((chunk, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => speakChinese(chunk.trim(), settings.ttsRate)}
                    className="font-hanzi inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 transition hover:border-rose-300 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                  >
                    <HanziText text={chunk.trim()} showToneColors={settings.showToneColors} />
                    <Volume2 className="h-3 w-3 opacity-45" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Example Sentence with 1-Click Sentence Mining */}
          {item.exampleCN && (
            <div className="rounded-2xl border border-stone-200/80 bg-white p-4 dark:border-stone-800 dark:bg-stone-900/60">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-stone-500 uppercase dark:text-stone-400">
                  <BookOpen className="h-3.5 w-3.5" />
                  Ví dụ ngữ cảnh (Bấm vào từng từ để tra & đào từ)
                </span>
                <button
                  type="button"
                  onClick={() => speakChinese(item.exampleCN, settings.ttsRate)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#C83E37] transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Nghe cả câu ({settings.ttsRate}x)
                </button>
              </div>
              <ClickableChineseSentence
                sentence={item.exampleCN}
                translationVI={item.exampleVI}
                category={item.category}
                allItems={allItems}
                settings={settings}
                size="md"
              />
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
                {item.exampleVI}
              </p>
            </div>
          )}

          {/* Pronunciation Check via Web SpeechRecognition */}
          <div className="rounded-2xl border border-stone-200/80 bg-stone-50/80 p-4 dark:border-stone-800 dark:bg-stone-800/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-700 dark:text-stone-200">
                  Luyện phát âm (Micro)
                </span>
                <div className="flex rounded-lg bg-stone-200/70 p-0.5 text-[11px] dark:bg-stone-800">
                  <button
                    type="button"
                    onClick={() => {
                      setMicTarget('word');
                      setSpeechDiff(null);
                      setSpokenText('');
                    }}
                    className={`rounded-md px-2 py-0.5 font-semibold transition ${
                      micTarget === 'word'
                        ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-700 dark:text-stone-100'
                        : 'text-stone-500'
                    }`}
                  >
                    Đọc từ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMicTarget('sentence');
                      setSpeechDiff(null);
                      setSpokenText('');
                    }}
                    className={`rounded-md px-2 py-0.5 font-semibold transition ${
                      micTarget === 'sentence'
                        ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-700 dark:text-stone-100'
                        : 'text-stone-500'
                    }`}
                  >
                    Đọc câu ví dụ
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleMic}
                disabled={!isSpeechRecognitionSupported()}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-45 ${
                  isListening
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-stone-900 text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="h-3.5 w-3.5 animate-pulse" />
                    Đang nghe... (Bấm dừng)
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    Bắt đầu đọc
                  </>
                )}
              </button>
            </div>

            {!isSpeechRecognitionSupported() && (
              <p className="mt-2 text-xs text-stone-500">
                Trình duyệt chưa hỗ trợ SpeechRecognition. Khuyến nghị mở trên Chrome / Edge.
              </p>
            )}

            {micError && (
              <div className="mt-2.5 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{micError}</span>
              </div>
            )}

            {(spokenText || speechDiff) && (
              <div className="mt-3 rounded-xl border border-stone-200 bg-white p-3 dark:border-stone-700 dark:bg-stone-900">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-500">Bạn vừa đọc:</span>
                  {speechDiff && (
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        speechDiff.accuracy >= 85
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : speechDiff.accuracy >= 50
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Độ khớp: {speechDiff.accuracy}%
                    </span>
                  )}
                </div>
                {speechDiff ? (
                  <p className="font-hanzi mt-1.5 flex flex-wrap gap-0.5 text-lg">
                    {speechDiff.segments.map((seg, i) => (
                      <span
                        key={i}
                        className={
                          seg.status === 'correct'
                            ? 'rounded bg-emerald-100/80 px-1 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : seg.status === 'missing'
                              ? 'rounded border border-dashed border-amber-400 px-1 text-amber-700 opacity-75 dark:text-amber-300'
                              : 'rounded bg-rose-100 px-1 text-rose-700 line-through dark:bg-rose-950/60 dark:text-rose-300'
                        }
                        title={
                          seg.status === 'correct'
                            ? 'Đúng'
                            : seg.status === 'missing'
                              ? 'Thiếu âm tiết này'
                              : 'Đọc thừa hoặc sai âm'
                        }
                      >
                        {seg.char}
                      </span>
                    ))}
                  </p>
                ) : (
                  <p className="font-hanzi mt-1 text-base text-stone-700 dark:text-stone-300">
                    {spokenText}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* FSRS-5 Rating Bar */}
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
