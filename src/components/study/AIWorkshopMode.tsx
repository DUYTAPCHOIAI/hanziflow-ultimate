import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertCircle,
  Award,
  BookMarked,
  CheckCircle2,
  History,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { countChineseChars } from '../../lib/chineseUtils';
import { db, deleteEssayRecord, getFallbackSnapshot, saveEssayRecord } from '../../lib/db';
import {
  evaluateEssayWithAI,
  evaluateSentenceWithAI,
  type EssayEvaluationResult,
  type SentenceEvaluationResult,
} from '../../lib/geminiService';
import { speakChinese } from '../../lib/speech';
import type { AppSettings, StudyItem } from '../../types/schema';

interface AIWorkshopModeProps {
  allItems: StudyItem[];
  settings: AppSettings;
  onGoToSettings: () => void;
}

const ESSAY_TOPICS = [
  {
    title: 'Học ngoại ngữ bền bỉ trong thời đại bận rộn',
    promptVI:
      'Viết một đoạn văn ngắn (80–150 chữ Hán) bàn về cách duy trì thói quen học ngoại ngữ hiệu quả dù công việc bận rộn.',
    theme: 'Nỗ lực & Thành công',
  },
  {
    title: 'Trí tuệ nhân tạo (AI) và tương lai công việc của người trẻ',
    promptVI:
      'Trình bày quan điểm của bạn (80–150 chữ Hán) về cơ hội và thách thức của AI đối với thị trường lao động hiện nay.',
    theme: 'Kinh tế & Phát triển',
  },
  {
    title: 'Cân bằng giữa sự nghiệp và đời sống cá nhân',
    promptVI:
      'Viết đoạn nghị luận (80–150 chữ Hán) về quan niệm hạnh phúc và cách cân bằng công việc – cuộc sống của người trẻ hiện đại.',
    theme: 'Xã hội & Quan điểm',
  },
  {
    title: 'Nắm bắt cơ hội và lên kế hoạch quản lý thời gian',
    promptVI:
      'Chia sẻ góc nhìn (80–150 chữ Hán) về tầm quan trọng của việc chuẩn bị từ sớm và tận dụng thời gian hiệu quả.',
    theme: 'Thời gian & Cơ hội',
  },
];

function pickRandom<T>(arr: T[], count: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export function AIWorkshopMode({
  allItems,
  settings,
  onGoToSettings,
}: AIWorkshopModeProps) {
  const [subMode, setSubMode] = useState<'sentence' | 'essay' | 'history'>('sentence');

  // Sub-mode A: Quick sentence creation
  const vocabPool = useMemo(
    () => allItems.filter((i) => i.type === 'vocab' || i.type === 'confusable'),
    [allItems],
  );
  const [seedTick, setSeedTick] = useState(0);
  const mandatoryVocab = useMemo(() => {
    void seedTick;
    return pickRandom(vocabPool, 3);
  }, [vocabPool, seedTick]);
  const [sentenceText, setSentenceText] = useState('');
  const [sentenceResult, setSentenceResult] = useState<SentenceEvaluationResult | null>(null);

  // Sub-mode B: HSK 4-5 Essay workshop
  const idiomPool = useMemo(() => allItems.filter((i) => i.type === 'idiom'), [allItems]);
  const [topicIdx, setTopicIdx] = useState(0);
  const [idiomTick, setIdiomTick] = useState(0);
  const activeTopic = ESSAY_TOPICS[topicIdx % ESSAY_TOPICS.length];
  const mandatoryIdioms = useMemo(() => {
    void idiomTick;
    const themed = idiomPool.filter((i) => i.subTag === activeTopic.theme);
    const source = themed.length >= 2 ? themed : idiomPool;
    return pickRandom(source, 2);
  }, [idiomPool, activeTopic.theme, idiomTick]);
  const [essayText, setEssayText] = useState('');
  const [essayResult, setEssayResult] = useState<EssayEvaluationResult | null>(null);

  // Shared AI status
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Essay History from Dexie (with safe fallback when IndexedDB is restricted)
  const dbEssayHistory = useLiveQuery(
    () =>
      db.essayRecords
        .orderBy('createdAt')
        .reverse()
        .toArray()
        .catch(() => []),
    [],
  );
  const fallbackSnap = getFallbackSnapshot();
  const essayHistory = fallbackSnap ? fallbackSnap.essayRecords : dbEssayHistory;

  const essayCharCount = countChineseChars(essayText);

  const handleGradeSentence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sentenceText.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setSentenceResult(null);

    try {
      const words = mandatoryVocab.map((w) => w.hanzi);
      const res = await evaluateSentenceWithAI({
        apiKey: settings.geminiApiKey,
        mandatoryWords: words,
        userSentence: sentenceText.trim(),
      });
      setSentenceResult(res);
      await saveEssayRecord({
        mode: 'sentence',
        promptTitle: `Đặt câu nhanh: ${words.join(' · ')}`,
        mandatoryWords: words,
        userText: sentenceText.trim(),
        charCount: countChineseChars(sentenceText),
        score: res.score,
        feedbackVI: res.feedbackVI,
        correctedCN: res.correctedCN,
        nativeUpgradeCN: res.nativeUpgradeCN,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi chấm câu AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleGradeEssay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!essayText.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setEssayResult(null);

    try {
      const idioms = mandatoryIdioms.map((i) => i.hanzi);
      const res = await evaluateEssayWithAI({
        apiKey: settings.geminiApiKey,
        topicTitle: `${activeTopic.title} — ${activeTopic.promptVI}`,
        mandatoryIdioms: idioms,
        userEssay: essayText.trim(),
      });
      setEssayResult(res);
      await saveEssayRecord({
        mode: 'essay',
        promptTitle: activeTopic.title,
        mandatoryWords: idioms,
        userText: essayText.trim(),
        charCount: essayCharCount,
        score: res.score,
        hskBand: res.hskBand,
        idiomCheck: res.idiomCheck,
        feedbackVI: res.feedbackVI,
        correctedCN: res.correctedCN,
        nativeUpgradeCN: res.nativeUpgradeCN,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi chấm luận AI.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="paper-card animate-card-in mx-auto w-full max-w-4xl rounded-3xl p-5 sm:p-8">
      {/* Top Tabs */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4 dark:border-stone-800">
        <div className="inline-flex flex-wrap rounded-xl bg-stone-100 p-1 dark:bg-stone-800/80">
          <button
            type="button"
            onClick={() => {
              setSubMode('sentence');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subMode === 'sentence'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-900 dark:text-stone-100'
                : 'text-stone-500 hover:text-stone-900 dark:text-stone-400'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#C83E37]" />
            Đặt câu nhanh (2–3 từ)
          </button>
          <button
            type="button"
            onClick={() => {
              setSubMode('essay');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subMode === 'essay'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-900 dark:text-stone-100'
                : 'text-stone-500 hover:text-stone-900 dark:text-stone-400'
            }`}
          >
            <BookMarked className="h-3.5 w-3.5 text-amber-600" />
            Viết đoạn HSK 4–5 (成语)
          </button>
          <button
            type="button"
            onClick={() => setSubMode('history')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subMode === 'history'
                ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-900 dark:text-stone-100'
                : 'text-stone-500 hover:text-stone-900 dark:text-stone-400'
            }`}
          >
            <History className="h-3.5 w-3.5 text-teal-600" />
            Lịch sử viết ({essayHistory?.length ?? 0})
          </button>
        </div>

        <span className="rounded-lg bg-stone-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-stone-500 dark:bg-stone-800 dark:text-stone-400">
          gemini-3.5-flash-lite
        </span>
      </div>

      {/* API Key Warning Banner */}
      {!settings.geminiApiKey.trim() && subMode !== 'history' && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              Bạn chưa nhập <strong>Gemini API Key</strong>. Nhập khóa miễn phí từ Google AI Studio
              để bật tính năng chấm điểm & sửa bài chuẩn bản xứ.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToSettings}
            className="rounded-xl bg-amber-700 px-3 py-1.5 font-bold text-white hover:bg-amber-800"
          >
            Đi tới Cài đặt
          </button>
        </div>
      )}

      {/* ==================== SUB-MODE A: QUICK SENTENCE ==================== */}
      {subMode === 'sentence' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Đặt 1–2 câu tiếng Trung kết hợp các từ khóa bắt buộc
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                AI sẽ chấm ngữ pháp, độ tự nhiên (1–10) và chỉ rõ lỗi dịch kiểu tiếng Việt.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSeedTick((t) => t + 1);
                setSentenceResult(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Đổi từ khóa
            </button>
          </div>

          {/* Mandatory Keywords */}
          <div className="grid gap-3 sm:grid-cols-3">
            {mandatoryVocab.map((w) => {
              const used = sentenceText.includes(w.hanzi);
              return (
                <div
                  key={w.id}
                  className={`rounded-2xl border p-3.5 transition ${
                    used
                      ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
                      : 'border-stone-200 bg-stone-50/70 dark:border-stone-800 dark:bg-stone-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-hanzi text-xl font-bold text-stone-900 dark:text-stone-100">
                      {w.hanzi}
                    </span>
                    {used && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                  </div>
                  <p className="text-xs text-stone-500">{w.pinyin}</p>
                  <p className="mt-1 line-clamp-2 text-xs font-medium text-stone-700 dark:text-stone-300">
                    {w.meaning}
                  </p>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleGradeSentence} className="space-y-3">
            <textarea
              rows={3}
              value={sentenceText}
              onChange={(e) => setSentenceText(e.target.value)}
              placeholder="Viết câu tiếng Trung kết hợp 3 từ khóa trên..."
              className="font-hanzi w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-lg text-stone-900 focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-stone-500">
                Số chữ Hán: <strong>{countChineseChars(sentenceText)}</strong>
              </span>
              <button
                type="submit"
                disabled={loading || !sentenceText.trim()}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#C83E37] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#A82C25] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {loading ? 'Gemini đang chấm bài...' : 'Gửi AI chấm điểm'}
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {sentenceResult && (
            <div className="animate-card-in space-y-4 rounded-2xl border border-stone-200 bg-stone-50/70 p-5 dark:border-stone-800 dark:bg-stone-900/50">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C83E37] text-lg font-extrabold text-white">
                    {sentenceResult.score}/10
                  </div>
                  <div className="text-xs">
                    <p className="font-bold text-stone-900 dark:text-stone-100">
                      Ngữ pháp: {sentenceResult.grammarScore}/10 · Độ tự nhiên:{' '}
                      {sentenceResult.naturalnessScore}/10
                    </p>
                    <p className="text-stone-500">Đã tự động lưu vào Lịch sử viết</p>
                  </div>
                </div>
              </div>

              {sentenceResult.keywordsUsed?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {sentenceResult.keywordsUsed.map((kw, i) => (
                    <span
                      key={i}
                      className={`rounded-xl px-3 py-1 text-xs font-semibold ${
                        kw.usedCorrectly
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      }`}
                    >
                      <span className="font-hanzi">{kw.word}</span>: {kw.note}
                    </span>
                  ))}
                </div>
              )}

              <div className="rounded-xl bg-white p-4 text-sm leading-relaxed text-stone-700 dark:bg-stone-900 dark:text-stone-300">
                <p className="mb-1 text-xs font-bold text-stone-500 uppercase">
                  Nhận xét chi tiết
                </p>
                {sentenceResult.feedbackVI}
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-sky-200/80 bg-sky-50/50 p-4 dark:border-sky-900/50 dark:bg-sky-950/20">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-800 uppercase dark:text-sky-300">
                      Câu đã sửa chuẩn
                    </span>
                    <button
                      type="button"
                      onClick={() => speakChinese(sentenceResult.correctedCN, settings.ttsRate)}
                      className="text-sky-700 dark:text-sky-300"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="font-hanzi text-base font-medium text-stone-900 dark:text-stone-100">
                    {sentenceResult.correctedCN}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-800 uppercase dark:text-emerald-300">
                      Nâng cấp chuẩn bản xứ
                    </span>
                    <button
                      type="button"
                      onClick={() => speakChinese(sentenceResult.nativeUpgradeCN, settings.ttsRate)}
                      className="text-emerald-700 dark:text-emerald-300"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="font-hanzi text-base font-medium text-stone-900 dark:text-stone-100">
                    {sentenceResult.nativeUpgradeCN}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-MODE B: HSK 4–5 ESSAY WORKSHOP ==================== */}
      {subMode === 'essay' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-4 dark:border-stone-800 dark:bg-stone-900/50">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                  Đề viết HSK 4–5 · {activeTopic.theme}
                </span>
                <h3 className="mt-1.5 text-base font-bold text-stone-900 dark:text-stone-100">
                  {activeTopic.title}
                </h3>
                <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                  {activeTopic.promptVI}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTopicIdx((idx) => idx + 1);
                  setIdiomTick((t) => t + 1);
                  setEssayResult(null);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Đổi đề bài
              </button>
            </div>

            {/* 2 Mandatory Writing Idioms */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {mandatoryIdioms.map((idm) => {
                const used = essayText.includes(idm.hanzi);
                return (
                  <div
                    key={idm.id}
                    className={`rounded-xl border p-3 transition ${
                      used
                        ? 'border-emerald-300 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/30'
                        : 'border-amber-200/80 bg-white dark:border-amber-900/40 dark:bg-stone-900'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-hanzi text-lg font-bold text-[#C83E37] dark:text-rose-400">
                        {idm.hanzi}
                      </span>
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        {idm.hanViet}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-stone-700 dark:text-stone-300">
                      {idm.meaning}
                    </p>
                    {idm.grammarRole && (
                      <p className="mt-1 text-[11px] text-stone-500">{idm.grammarRole}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleGradeEssay} className="space-y-3">
            <textarea
              rows={6}
              value={essayText}
              onChange={(e) => setEssayText(e.target.value)}
              placeholder="Viết đoạn văn 80–150 chữ Hán, lồng ghép tự nhiên 2 thành ngữ bắt buộc ở trên..."
              className="font-hanzi w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-base leading-relaxed text-stone-900 focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`font-bold ${
                    essayCharCount >= 80 && essayCharCount <= 160
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-stone-500'
                  }`}
                >
                  {essayCharCount} / 80–150 chữ Hán
                </span>
              </div>

              <button
                type="submit"
                disabled={loading || essayCharCount < 15}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#C83E37] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#A82C25] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Award className="h-4 w-4" />
                )}
                {loading ? 'Giám khảo AI đang chấm luận...' : 'Chấm Band HSK & Nâng cấp bài viết'}
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {essayResult && (
            <div className="animate-card-in space-y-4 rounded-2xl border border-stone-200 bg-stone-50/70 p-5 dark:border-stone-800 dark:bg-stone-900/50">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C83E37] text-lg font-extrabold text-white">
                    {essayResult.score}/10
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-stone-900 dark:text-stone-100">
                      Đánh giá Band: {essayResult.hskBand}
                    </p>
                    <p className="text-xs text-stone-500">
                      Đã lưu vào kho Lịch sử viết để theo dõi tiến bộ
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-4 text-xs leading-relaxed text-stone-800 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-stone-200">
                <p className="mb-1 font-bold text-amber-900 uppercase dark:text-amber-300">
                  Kiểm tra độ chuẩn xác Thành ngữ (成语)
                </p>
                {essayResult.idiomCheck}
              </div>

              <div className="rounded-xl bg-white p-4 text-sm leading-relaxed text-stone-700 dark:bg-stone-900 dark:text-stone-300">
                <p className="mb-1 text-xs font-bold text-stone-500 uppercase">
                  Phân tích chi tiết từ giám khảo
                </p>
                {essayResult.feedbackVI}
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-sky-200/80 bg-sky-50/50 p-4 dark:border-sky-900/50 dark:bg-sky-950/20">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-800 uppercase dark:text-sky-300">
                      Bản đã sửa sạch lỗi
                    </span>
                    <button
                      type="button"
                      onClick={() => speakChinese(essayResult.correctedCN, settings.ttsRate)}
                      className="text-sky-700 dark:text-sky-300"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="font-hanzi text-sm leading-relaxed text-stone-900 dark:text-stone-100">
                    {essayResult.correctedCN}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-800 uppercase dark:text-emerald-300">
                      Bài mẫu nâng Band bản xứ
                    </span>
                    <button
                      type="button"
                      onClick={() => speakChinese(essayResult.nativeUpgradeCN, settings.ttsRate)}
                      className="text-emerald-700 dark:text-emerald-300"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="font-hanzi text-sm leading-relaxed text-stone-900 dark:text-stone-100">
                    {essayResult.nativeUpgradeCN}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-MODE C: ESSAY HISTORY ==================== */}
      {subMode === 'history' && (
        <div className="space-y-3">
          {!essayHistory || essayHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 p-10 text-center text-sm text-stone-500 dark:border-stone-700">
              Chưa có bài viết nào được lưu. Hãy thử đặt câu hoặc viết đoạn HSK 4–5 để theo dõi đà
              tiến bộ của bạn!
            </div>
          ) : (
            essayHistory.map((rec) => (
              <details
                key={rec.id}
                className="group rounded-2xl border border-stone-200 bg-stone-50/60 p-4 dark:border-stone-800 dark:bg-stone-900/50"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          rec.mode === 'essay'
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-300'
                        }`}
                      >
                        {rec.mode === 'essay' ? 'Viết luận' : 'Đặt câu'}
                      </span>
                      <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                        {rec.promptTitle}
                      </span>
                      {rec.hskBand && (
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          · {rec.hskBand}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-stone-500">
                      {new Date(rec.createdAt).toLocaleString('vi-VN')} · {rec.charCount} chữ Hán ·
                      Từ khóa: {rec.mandatoryWords.join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded-xl bg-[#C83E37] px-2.5 py-1 text-xs font-extrabold text-white">
                      {rec.score}/10
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        void deleteEssayRecord(rec.id);
                      }}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      title="Xóa bản ghi này"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </summary>

                <div className="mt-4 space-y-3 border-t border-stone-200 pt-3 text-xs dark:border-stone-800">
                  <div>
                    <p className="font-bold text-stone-500 uppercase">Bài viết gốc của bạn:</p>
                    <p className="font-hanzi mt-1 text-sm leading-relaxed text-stone-800 dark:text-stone-200">
                      {rec.userText}
                    </p>
                  </div>
                  {rec.idiomCheck && (
                    <div>
                      <p className="font-bold text-amber-700 uppercase dark:text-amber-400">
                        Kiểm tra thành ngữ:
                      </p>
                      <p className="mt-0.5 text-stone-700 dark:text-stone-300">{rec.idiomCheck}</p>
                    </div>
                  )}
                  <div>
                    <p className="font-bold text-stone-500 uppercase">Nhận xét:</p>
                    <p className="mt-0.5 text-stone-700 dark:text-stone-300">{rec.feedbackVI}</p>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    <div className="rounded-xl bg-white p-3 dark:bg-stone-900">
                      <p className="font-bold text-sky-700 dark:text-sky-400">Bản sửa lỗi:</p>
                      <p className="font-hanzi mt-1 text-sm">{rec.correctedCN}</p>
                    </div>
                    <div className="rounded-xl bg-white p-3 dark:bg-stone-900">
                      <p className="font-bold text-emerald-700 dark:text-emerald-400">
                        Bản nâng cấp bản xứ:
                      </p>
                      <p className="font-hanzi mt-1 text-sm">{rec.nativeUpgradeCN}</p>
                    </div>
                  </div>
                </div>
              </details>
            ))
          )}
        </div>
      )}
    </div>
  );
}
