import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  RotateCcw,
  ShieldAlert,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { generateClozeForItem, normalizeChineseForGrading } from '../../lib/chineseUtils';
import { flagItemForRescue, recordItemReview } from '../../lib/db';
import type { MascotMood } from '../../lib/mascotUtils';
import type { AppSettings, StudyItem } from '../../types/schema';
import { HanziText } from '../shared/HanziText';
import { StudyMascot } from '../shared/StudyMascot';

interface SprintModeProps {
  allItems: StudyItem[];
  settings: AppSettings;
  onGoToWeakness: () => void;
}

type SprintQuestionKind = 'cloze' | 'confusable' | 'translation' | 'idiom';

interface SprintQuestion {
  id: string;
  item: StudyItem;
  kind: SprintQuestionKind;
  kindLabel: string;
  promptTitle: string;
  promptBody: string;
  promptSub?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

function shuffle<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildSprintDeck(allItems: StudyItem[], totalCount: number): SprintQuestion[] {
  const questions: SprintQuestion[] = [];
  const usedIds = new Set<string>();

  const confusables = shuffle(allItems.filter((i) => i.type === 'confusable' && i.contrastPair));
  const idioms = shuffle(allItems.filter((i) => i.type === 'idiom' && i.exampleCN.includes(i.hanzi)));
  const vocabs = shuffle(allItems.filter((i) => i.type === 'vocab' || i.type === 'spoken'));

  const targetConf = Math.min(confusables.length, Math.max(2, Math.floor(totalCount * 0.25)));
  const targetIdiom = Math.min(idioms.length, Math.max(2, Math.floor(totalCount * 0.25)));
  const targetCloze = Math.floor(totalCount * 0.25);

  // 1. Confusable choice questions
  for (const item of confusables.slice(0, targetConf)) {
    if (!item.contrastPair) continue;
    const usePartner = Math.random() > 0.5;
    const targetWord = usePartner ? item.contrastPair.partnerHanzi : item.hanzi;
    const sentence = usePartner ? item.contrastPair.contrastExampleCN : item.exampleCN;
    const meaningVI = usePartner ? item.contrastPair.contrastExampleVI : item.exampleVI;
    if (!sentence.includes(targetWord)) continue;

    usedIds.add(item.id);
    const distractors = shuffle(
      allItems.filter(
        (x) => x.hanzi !== item.hanzi && x.hanzi !== item.contrastPair!.partnerHanzi && x.hanzi.length <= 4,
      ),
    )
      .slice(0, 2)
      .map((x) => x.hanzi);

    questions.push({
      id: `sp-conf-${item.id}`,
      item,
      kind: 'confusable',
      kindLabel: 'Chọn từ dễ nhầm',
      promptTitle: 'Chọn từ chính xác điền vào chỗ trống:',
      promptBody: sentence.replace(targetWord, '（ ＿＿＿ ）'),
      promptSub: meaningVI,
      options: shuffle([item.hanzi, item.contrastPair.partnerHanzi, ...distractors]),
      correctAnswer: targetWord,
      explanation: item.contrastPair.differenceVI,
    });
  }

  // 2. Idiom fill questions
  for (const item of idioms.slice(0, targetIdiom)) {
    usedIds.add(item.id);
    const otherIdioms = shuffle(idioms.filter((x) => x.id !== item.id))
      .slice(0, 3)
      .map((x) => x.hanzi);

    questions.push({
      id: `sp-idm-${item.id}`,
      item,
      kind: 'idiom',
      kindLabel: 'Điền Thành ngữ (成语)',
      promptTitle: 'Chọn thành ngữ HSK 4–5 khớp ngữ cảnh:',
      promptBody: item.exampleCN.replace(item.hanzi, '（ ＿＿＿＿ ）'),
      promptSub: item.exampleVI,
      options: shuffle([item.hanzi, ...otherIdioms]),
      correctAnswer: item.hanzi,
      explanation: `${item.hanzi} (${item.hanViet ?? item.pinyin}): ${item.meaning}`,
    });
  }

  // 3. Context Cloze MCQ
  let clozeAdded = 0;
  for (const item of vocabs) {
    if (clozeAdded >= targetCloze) break;
    if (usedIds.has(item.id)) continue;
    const cloze = generateClozeForItem(item);
    if (!cloze || cloze.answer.length > 6) continue;

    const distractors = shuffle(
      allItems.filter((x) => x.id !== item.id && x.type === 'vocab' && x.hanzi.length <= 4),
    )
      .slice(0, 3)
      .map((x) => x.hanzi);

    if (distractors.length < 3) continue;
    usedIds.add(item.id);
    clozeAdded++;

    questions.push({
      id: `sp-cloze-${item.id}`,
      item,
      kind: 'cloze',
      kindLabel: 'Điền khuyết ngữ cảnh',
      promptTitle: 'Chọn từ phù hợp nhất hoàn thiện câu:',
      promptBody: `${cloze.beforeBlank}（ ＿＿＿ ）${cloze.afterBlank}`,
      promptSub: item.exampleVI,
      options: shuffle([cloze.answer, ...distractors]),
      correctAnswer: cloze.answer,
      explanation: `${item.hanzi} (${item.pinyin}): ${item.meaning}`,
    });
  }

  // 4. Fill remaining with rapid Translation MCQ
  for (const item of shuffle(allItems)) {
    if (questions.length >= totalCount) break;
    if (usedIds.has(item.id)) continue;
    usedIds.add(item.id);

    const distractors = shuffle(allItems.filter((x) => x.id !== item.id))
      .slice(0, 3)
      .map((x) => x.meaning);

    questions.push({
      id: `sp-trans-${item.id}`,
      item,
      kind: 'translation',
      kindLabel: 'Dịch nhanh phản xạ',
      promptTitle: 'Chọn nghĩa tiếng Việt chính xác nhất:',
      promptBody: item.hanzi,
      promptSub: item.exampleCN,
      options: shuffle([item.meaning, ...distractors]),
      correctAnswer: item.meaning,
      explanation: `${item.hanzi} (${item.pinyin}${item.hanViet ? ` · ${item.hanViet}` : ''}): ${item.meaning}`,
    });
  }

  return shuffle(questions);
}

export function SprintMode({ allItems, settings, onGoToWeakness }: SprintModeProps) {
  const [phase, setPhase] = useState<'setup' | 'running' | 'summary'>('setup');
  const [durationMin, setDurationMin] = useState<5 | 10>(5);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [questions, setQuestions] = useState<SprintQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [wrongItems, setWrongItems] = useState<Array<{ q: SprintQuestion; picked: string }>>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [questionStartMs, setQuestionStartMs] = useState(() => Date.now());

  // Countdown Timer
  useEffect(() => {
    if (phase !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setPhase('summary');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const startSprint = (minutes: 5 | 10) => {
    const count = minutes === 5 ? 12 : 24;
    const deck = buildSprintDeck(allItems, count);
    setDurationMin(minutes);
    setSecondsLeft(minutes * 60);
    setQuestions(deck);
    setCurrentIdx(0);
    setSelectedOpt(null);
    setWrongItems([]);
    setCorrectCount(0);
    setQuestionStartMs(Date.now());
    setPhase('running');
  };

  const handleSelectOption = async (opt: string) => {
    if (selectedOpt !== null) return;
    const q = questions[currentIdx];
    if (!q) return;

    setSelectedOpt(opt);
    const isRight =
      normalizeChineseForGrading(opt) === normalizeChineseForGrading(q.correctAnswer) ||
      opt === q.correctAnswer;

    const elapsed = Date.now() - questionStartMs;

    if (isRight) {
      setCorrectCount((c) => c + 1);
      await recordItemReview({
        item: q.item,
        rating: 3,
        durationMs: elapsed,
        mode: 'sprint',
        targetRetention: settings.targetRetention,
      });
    } else {
      setWrongItems((prev) => [...prev, { q, picked: opt }]);
      // Route wrong answer immediately into Weakness Tracker (rescueFlag = true) & FSRS Again
      await flagItemForRescue(q.item.id, true);
      await recordItemReview({
        item: q.item,
        rating: 1,
        durationMs: elapsed,
        mode: 'sprint',
        targetRetention: settings.targetRetention,
        forceRescue: true,
      });
    }
  };

  const handleNextQuestion = () => {
    if (currentIdx + 1 >= questions.length) {
      setPhase('summary');
      return;
    }
    setCurrentIdx((i) => i + 1);
    setSelectedOpt(null);
    setQuestionStartMs(Date.now());
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (phase === 'setup') {
    return (
      <div className="paper-card animate-card-in mx-auto max-w-2xl rounded-3xl p-6 text-center sm:p-10">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-[#C83E37] dark:bg-rose-950/50 dark:text-rose-400">
          <Flame className="h-7 w-7" />
        </div>
        <h2 className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
          Luyện Đề Tốc Độ (Mini Sprint)
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-stone-600 dark:text-stone-400">
          Trộn tổng hợp 4 dạng bài thực chiến: <strong>Điền khuyết</strong>,{' '}
          <strong>Từ dễ nhầm</strong>, <strong>Dịch nhanh</strong> và{' '}
          <strong>Thành ngữ HSK 4–5</strong>. Mọi câu làm sai sẽ tự động chuyển thẳng vào{' '}
          <strong>Danh Sách Cần Giải Cứu</strong>.
        </p>

        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => startSprint(5)}
            className="group rounded-2xl border-2 border-stone-200 bg-white p-5 text-left transition hover:border-[#C83E37] dark:border-stone-700 dark:bg-stone-900"
          >
            <div className="flex items-center justify-between">
              <span className="text-lg font-extrabold text-stone-900 dark:text-stone-100">
                Sprint 5 phút
              </span>
              <Clock className="h-5 w-5 text-[#C83E37]" />
            </div>
            <p className="mt-1 text-xs text-stone-500">12 câu hỗn hợp · Khởi động phản xạ nhanh</p>
          </button>

          <button
            type="button"
            onClick={() => startSprint(10)}
            className="group rounded-2xl border-2 border-stone-200 bg-white p-5 text-left transition hover:border-[#C83E37] dark:border-stone-700 dark:bg-stone-900"
          >
            <div className="flex items-center justify-between">
              <span className="text-lg font-extrabold text-stone-900 dark:text-stone-100">
                Sprint 10 phút
              </span>
              <Flame className="h-5 w-5 text-amber-600" />
            </div>
            <p className="mt-1 text-xs text-stone-500">24 câu hỗn hợp · Cường độ thi HSK thực tế</p>
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'summary') {
    const answered = correctCount + wrongItems.length;
    const accuracy = answered > 0 ? Math.round((correctCount / answered) * 100) : 0;

    return (
      <div className="paper-card animate-card-in mx-auto max-w-3xl rounded-3xl p-6 sm:p-8">
        <div className="text-center">
          {(settings.mascotType ?? 'cat') !== 'off' ? (
            <div className="mb-3">
              <StudyMascot
                mascotType={settings.mascotType ?? 'cat'}
                mood="celebrate"
                size="celebrate"
                message={
                  accuracy >= 80
                    ? `Đỉnh cao luôn! Sprint ${durationMin} phút đạt ${accuracy}%!`
                    : `Hoan hô đã về đích! Các câu sai đã vào Giải cứu để ôn lại nha!`
                }
              />
            </div>
          ) : (
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <Trophy className="h-7 w-7" />
            </div>
          )}
          <h2 className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            Hoàn thành Sprint {durationMin} phút!
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Đúng {correctCount}/{answered} câu · Độ chính xác {accuracy}%
          </p>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-emerald-50 p-4 dark:bg-emerald-950/30">
            <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
              {correctCount}
            </p>
            <p className="text-xs font-medium text-stone-600 dark:text-stone-400">Câu đúng</p>
          </div>
          <div className="rounded-2xl bg-rose-50 p-4 dark:bg-rose-950/30">
            <p className="text-2xl font-extrabold text-rose-700 dark:text-rose-400">
              {wrongItems.length}
            </p>
            <p className="text-xs font-medium text-stone-600 dark:text-stone-400">
              Đã vào Giải cứu
            </p>
          </div>
          <div className="rounded-2xl bg-stone-100 p-4 dark:bg-stone-800">
            <p className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
              {accuracy}%
            </p>
            <p className="text-xs font-medium text-stone-600 dark:text-stone-400">Chính xác</p>
          </div>
        </div>

        {wrongItems.length > 0 && (
          <div className="mt-6 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-rose-700 dark:text-rose-400">
                <ShieldAlert className="h-4 w-4" />
                Các câu sai đã tự động đưa vào Danh Sách Cần Giải Cứu:
              </h3>
              <button
                type="button"
                onClick={onGoToWeakness}
                className="text-xs font-bold text-[#C83E37] underline-offset-2 hover:underline dark:text-rose-400"
              >
                Mở Danh Sách Giải Cứu →
              </button>
            </div>

            {wrongItems.map(({ q, picked }, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-3.5 text-xs dark:border-rose-900/50 dark:bg-rose-950/20"
              >
                <p className="font-hanzi text-sm font-semibold text-stone-900 dark:text-stone-100">
                  {q.promptBody}
                </p>
                <p className="mt-1 text-stone-600 dark:text-stone-400">
                  Bạn chọn: <span className="font-bold text-rose-600 line-through">{picked}</span> ·
                  Đáp án đúng:{' '}
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {q.correctAnswer}
                  </span>
                </p>
                <p className="mt-1 text-stone-500">{q.explanation}</p>
              </div>
            ))}
          </div>
        )}

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#C83E37] px-6 py-3 text-sm font-bold text-white hover:bg-[#A82C25]"
          >
            <RotateCcw className="h-4 w-4" />
            Chơi Sprint mới
          </button>
        </div>
      </div>
    );
  }

  // Running phase
  const q = questions[currentIdx];
  if (!q) return null;

  const isCorrectPicked =
    selectedOpt !== null &&
    (selectedOpt === q.correctAnswer ||
      normalizeChineseForGrading(selectedOpt) === normalizeChineseForGrading(q.correctAnswer));

  const sprintMood: MascotMood =
    selectedOpt === null ? 'idle' : isCorrectPicked ? 'happy' : 'sad';
  const sprintMsg =
    selectedOpt === null
      ? 'Tập trung tốc độ nhé, chọn nhanh nào!'
      : isCorrectPicked
        ? 'Chuẩn đét! Phản xạ nhanh quá!'
        : 'Huhu hơi nhầm xíu, đã lưu vào Giải cứu rồi nha!';

  return (
    <div className="paper-card animate-card-in mx-auto max-w-3xl rounded-3xl p-5 sm:p-8">
      {/* Top Progress + Timer */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-700 dark:bg-stone-800 dark:text-stone-200">
            Câu {currentIdx + 1} / {questions.length}
          </span>
          <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-bold text-[#C83E37] dark:bg-rose-950/50 dark:text-rose-300">
            {q.kindLabel}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <StudyMascot
            mascotType={settings.mascotType ?? 'cat'}
            mood={sprintMood}
            message={sprintMsg}
          />
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-sm font-extrabold ${
              secondsLeft <= 30
                ? 'animate-pulse bg-rose-600 text-white'
                : 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatTimer(secondsLeft)}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
        <div
          className="h-full rounded-full bg-[#C83E37] transition-all duration-300"
          style={{ width: `${((currentIdx + (selectedOpt ? 1 : 0)) / questions.length) * 100}%` }}
        />
      </div>

      {/* Question Prompt */}
      <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-5 text-center dark:border-stone-800 dark:bg-stone-900/50">
        <p className="text-xs font-bold text-stone-500 uppercase">{q.promptTitle}</p>
        <p className="mt-3 text-2xl leading-relaxed font-semibold text-stone-900 dark:text-stone-100">
          <HanziText
            text={q.promptBody}
            showToneColors={settings.showToneColors}
            showRubyPinyin={settings.showPinyin && q.kind !== 'translation'}
          />
        </p>
        {q.promptSub && (
          <p className="mt-2.5 text-sm text-stone-600 dark:text-stone-400">{q.promptSub}</p>
        )}
      </div>

      {/* Options */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {q.options.map((opt, idx) => {
          const isPicked = selectedOpt === opt;
          const isAnswer = opt === q.correctAnswer;
          let cls =
            'border-stone-200 bg-white hover:border-[#C83E37] dark:border-stone-700 dark:bg-stone-900 dark:hover:border-rose-500';

          if (selectedOpt !== null) {
            if (isAnswer) {
              cls =
                'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200';
            } else if (isPicked && !isAnswer) {
              cls = 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200';
            } else {
              cls = 'border-stone-200 bg-stone-50/50 opacity-50 dark:border-stone-800 dark:bg-stone-900/40';
            }
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={selectedOpt !== null}
              onClick={() => handleSelectOption(opt)}
              className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3.5 text-left text-sm font-semibold transition ${cls}`}
            >
              <span className={q.kind !== 'translation' ? 'font-hanzi text-lg' : ''}>{opt}</span>
              {selectedOpt !== null && isAnswer && (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              )}
              {selectedOpt !== null && isPicked && !isAnswer && (
                <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
              )}
            </button>
          );
        })}
      </div>

      {/* Immediate Explanation + Next Button */}
      {selectedOpt !== null && (
        <div className="animate-card-in mt-5 flex flex-col items-start justify-between gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-4 sm:flex-row sm:items-center dark:border-stone-800 dark:bg-stone-800/50">
          <div className="text-xs leading-relaxed text-stone-700 dark:text-stone-300">
            {!isCorrectPicked && (
              <p className="mb-1 flex items-center gap-1 font-bold text-rose-600 dark:text-rose-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                Đã thêm tự động vào Danh Sách Cần Giải Cứu!
              </p>
            )}
            <p>{q.explanation}</p>
          </div>
          <button
            type="button"
            onClick={handleNextQuestion}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#C83E37] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#A82C25]"
          >
            {currentIdx + 1 >= questions.length ? 'Xem tổng kết' : 'Câu tiếp theo'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
