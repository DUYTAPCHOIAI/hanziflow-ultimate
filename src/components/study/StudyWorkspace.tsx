import {
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Flame,
  Layers,
  MessageSquareQuote,
  Puzzle,
  RotateCcw,
  Scale,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { recordItemReview } from '../../lib/db';
import { isItemDue, isItemNew, isItemWeak } from '../../lib/fsrsEngine';
import { speakChinese } from '../../lib/speech';
import {
  CATEGORY_META,
  type AppSettings,
  type Category,
  type FSRSRating,
  type StudyItem,
  type StudyModeKey,
} from '../../types/schema';
import { pickMascotMessage, type MascotMood } from '../../lib/mascotUtils';
import { GlobalStudyToolbar } from '../shared/GlobalStudyToolbar';
import { HanziWriterModal } from '../shared/HanziWriterModal';
import { StudyMascot } from '../shared/StudyMascot';
import { AIWorkshopMode } from './AIWorkshopMode';
import { ClozeStudyMode } from './ClozeStudyMode';
import { GrammarConfusableMode } from './GrammarConfusableMode';
import { SentenceMinerMode } from './SentenceMinerMode';
import { SprintMode } from './SprintMode';
import { TranslateStudyMode } from './TranslateStudyMode';
import { VocabStudyMode } from './VocabStudyMode';

interface StudyWorkspaceProps {
  allItems: StudyItem[];
  settings: AppSettings;
  initialMode?: StudyModeKey;
  initialCategory?: Category | 'ALL' | 'RESCUE';
  onUpdateSettings: (patch: Partial<Omit<AppSettings, 'id'>>) => void;
  onGoToSettings: () => void;
  onGoToWeakness: () => void;
}

const MODE_TABS: Array<{
  key: StudyModeKey;
  label: string;
  short: string;
  icon: typeof Layers;
}> = [
  { key: 'interleaved', label: 'Phiên Xen Kẽ (FSRS)', short: 'Xen kẽ', icon: Layers },
  { key: 'vocab', label: '1. Từ vựng & Nói', short: 'Từ vựng', icon: BookOpen },
  { key: 'grammar', label: '2. Ngữ pháp & Dễ nhầm', short: 'Ngữ pháp', icon: Scale },
  { key: 'sentence', label: '3. Đọc i+1 & Nghe chép', short: 'Luyện câu', icon: MessageSquareQuote },
  { key: 'cloze', label: '4. Điền khuyết', short: 'Điền khuyết', icon: Puzzle },
  { key: 'translate', label: '5. Dịch 2 chiều', short: 'Dịch 2 chiều', icon: ArrowLeftRight },
  { key: 'ai_workshop', label: '6. Xưởng Viết AI', short: 'Viết AI', icon: Sparkles },
  { key: 'sprint', label: '7. Sprint Tốc độ', short: 'Sprint', icon: Flame },
];

export type ContentTypeFilter =
  | 'random'
  | 'vocab'
  | 'grammar_confusable'
  | 'spoken'
  | 'idiom';

const CONTENT_FILTER_OPTIONS: Array<{ value: ContentTypeFilter; label: string }> = [
  { value: 'random', label: '🎲 Ngẫu nhiên (Học xen kẽ)' },
  { value: 'vocab', label: '📖 Chỉ Từ vựng' },
  { value: 'grammar_confusable', label: '📐 Chỉ Ngữ pháp & Từ dễ nhầm' },
  { value: 'spoken', label: '💬 Chỉ Câu giao tiếp' },
  { value: 'idiom', label: '✍️ Chỉ Thành ngữ viết' },
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function computeOrderedQueueIds(
  allItems: StudyItem[],
  mode: StudyModeKey,
  filterCategory: Category | 'ALL' | 'RESCUE',
  contentFilter: ContentTypeFilter,
  topicFilter: string,
  dailyNewLimit: number,
  nowMs: number,
): string[] {
  if (mode === 'ai_workshop' || mode === 'sprint') return [];

  let pool = allItems;

  // 1. Category / Rescue filter
  if (filterCategory === 'RESCUE') {
    pool = pool.filter((i) => isItemWeak(i));
  } else if (filterCategory !== 'ALL') {
    pool = pool.filter((i) => i.category === filterCategory);
  }

  // 2. Topic filter
  if (topicFilter !== 'ALL') {
    pool = pool.filter((i) => (i.topic || '') === topicFilter);
  }

  // 3. Explicit Content Type filter
  if (contentFilter === 'vocab') {
    pool = pool.filter((i) => i.type === 'vocab');
  } else if (contentFilter === 'grammar_confusable') {
    pool = pool.filter((i) => i.type === 'grammar' || i.type === 'confusable');
  } else if (contentFilter === 'spoken') {
    pool = pool.filter((i) => i.type === 'spoken');
  } else if (contentFilter === 'idiom') {
    pool = pool.filter((i) => i.type === 'idiom');
  }

  // 4. Mode-specific purity constraints
  if (mode === 'vocab') {
    // Default in "1. Từ vựng & Nói": strictly type === 'vocab' so Vietnamese grammar formulas never enter stroke practice
    if (contentFilter === 'random') {
      pool = pool.filter((i) => i.type === 'vocab');
    } else {
      // Even if user chose another filter while on Vocab tab, exclude grammar formulas with Vietnamese labels
      pool = pool.filter((i) => i.type !== 'grammar');
    }
  } else if (mode === 'grammar') {
    const onlyGram = pool.filter((i) => i.type === 'grammar' || i.type === 'confusable');
    if (onlyGram.length > 0 || contentFilter === 'grammar_confusable') {
      pool = onlyGram;
    }
  } else if (mode === 'cloze' || mode === 'sentence' || mode === 'translate') {
    const withEx = pool.filter((i) => Boolean(i.exampleCN?.trim()));
    if (withEx.length > 0) pool = withEx;
  }

  const due = pool.filter((i) => isItemDue(i, nowMs)).sort((a, b) => a.fsrs.due - b.fsrs.due);
  const rawFresh = pool.filter((i) => isItemNew(i));
  const fresh = (contentFilter === 'random' ? shuffleArray(rawFresh) : rawFresh).slice(
    0,
    dailyNewLimit,
  );
  const upcoming = pool
    .filter((i) => !isItemDue(i, nowMs) && !isItemNew(i))
    .sort((a, b) => a.fsrs.due - b.fsrs.due);

  const ordered = [
    ...due,
    ...fresh,
    ...(due.length + fresh.length < 10 ? upcoming.slice(0, 15) : []),
  ];
  return ordered.map((i) => i.id);
}

export function StudyWorkspace({
  allItems,
  settings,
  initialMode = 'interleaved',
  initialCategory = 'ALL',
  onUpdateSettings,
  onGoToSettings,
  onGoToWeakness,
}: StudyWorkspaceProps) {
  const [mode, setMode] = useState<StudyModeKey>(initialMode);
  const [filterCategory, setFilterCategory] = useState<Category | 'ALL' | 'RESCUE'>(initialCategory);
  const [contentFilter, setContentFilter] = useState<ContentTypeFilter>(
    initialMode === 'vocab' ? 'vocab' : 'random',
  );
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [queueIds, setQueueIds] = useState<string[]>(() =>
    computeOrderedQueueIds(
      allItems,
      initialMode,
      initialCategory,
      initialMode === 'vocab' ? 'vocab' : 'random',
      'ALL',
      settings.dailyNewLimit,
      Date.now(),
    ),
  );
  const [cursor, setCursor] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [writerText, setWriterText] = useState<string | null>(null);
  const [mascotMood, setMascotMood] = useState<MascotMood>('idle');
  const [mascotMsg, setMascotMsg] = useState<string>(
    'Tập trung nhé, bạn làm tốt lắm!',
  );
  const mascotTimerRef = useRef<number | null>(null);
  const cardStartRef = useRef<number>(0);

  useEffect(() => {
    cardStartRef.current = Date.now();
    return () => {
      if (mascotTimerRef.current !== null) {
        window.clearTimeout(mascotTimerRef.current);
      }
    };
  }, []);

  const triggerMascot = useCallback(
    (
      mood: MascotMood,
      customMessage?: string,
      variant: 'good' | 'easy' | 'default' = 'default',
    ) => {
      if (mascotTimerRef.current !== null) {
        window.clearTimeout(mascotTimerRef.current);
      }
      setMascotMood(mood);
      setMascotMsg(customMessage ?? pickMascotMessage(mood, variant));
      if (mood !== 'idle' && mood !== 'celebrate') {
        mascotTimerRef.current = window.setTimeout(() => {
          setMascotMood('idle');
          setMascotMsg(pickMascotMessage('idle'));
          mascotTimerRef.current = null;
        }, 3500);
      }
    },
    [],
  );

  const availableTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allItems) {
      if (item.topic?.trim()) {
        const t = item.topic.trim();
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [allItems]);

  const rebuildQueue = useCallback(
    (
      nextMode: StudyModeKey,
      nextCat: Category | 'ALL' | 'RESCUE',
      nextContent: ContentTypeFilter,
      nextTopic: string,
    ) => {
      setQueueIds(
        computeOrderedQueueIds(
          allItems,
          nextMode,
          nextCat,
          nextContent,
          nextTopic,
          settings.dailyNewLimit,
          Date.now(),
        ),
      );
      setCursor(0);
      setRevealed(false);
      cardStartRef.current = Date.now();
    },
    [allItems, settings.dailyNewLimit],
  );

  const handleModeChange = (nextMode: StudyModeKey) => {
    // Automatically align default content filter when entering Vocab or Grammar tabs
    const nextContent: ContentTypeFilter =
      nextMode === 'vocab'
        ? 'vocab'
        : nextMode === 'grammar'
          ? 'grammar_confusable'
          : contentFilter === 'vocab' || contentFilter === 'grammar_confusable'
            ? 'random'
            : contentFilter;
    setMode(nextMode);
    setContentFilter(nextContent);
    rebuildQueue(nextMode, filterCategory, nextContent, topicFilter);
  };

  const handleFilterChange = (nextCat: Category | 'ALL' | 'RESCUE') => {
    setFilterCategory(nextCat);
    rebuildQueue(mode, nextCat, contentFilter, topicFilter);
  };

  const handleContentFilterChange = (nextContent: ContentTypeFilter) => {
    setContentFilter(nextContent);
    rebuildQueue(mode, filterCategory, nextContent, topicFilter);
  };

  const handleTopicFilterChange = (nextTopic: string) => {
    setTopicFilter(nextTopic);
    rebuildQueue(mode, filterCategory, contentFilter, nextTopic);
  };

  const itemById = useMemo(() => {
    const map = new Map<string, StudyItem>();
    for (const it of allItems) map.set(it.id, it);
    return map;
  }, [allItems]);

  const currentItem = queueIds[cursor] ? itemById.get(queueIds[cursor]) : undefined;

  // Determine concrete sub-mode during Interleaved Session
  const effectiveMode: StudyModeKey = useMemo(() => {
    if (mode !== 'interleaved' || !currentItem) return mode;
    if (currentItem.type === 'grammar' || currentItem.type === 'confusable') return 'grammar';
    const cycle = cursor % 3;
    if (cycle === 0) return 'vocab';
    if (cycle === 1) return 'cloze';
    return 'translate';
  }, [mode, currentItem, cursor]);

  const handleRate = useCallback(
    async (rating: FSRSRating) => {
      if (!currentItem) return;
      const durationMs = Date.now() - cardStartRef.current;

      // Trigger expressive animated mascot reaction immediately
      if (rating === 1) {
        triggerMascot('sad');
      } else if (rating === 2) {
        triggerMascot('sweat');
      } else if (rating === 3) {
        triggerMascot('happy', undefined, 'good');
      } else {
        triggerMascot('happy', undefined, 'easy');
      }

      await recordItemReview({
        item: currentItem,
        rating,
        durationMs,
        mode: effectiveMode,
        targetRetention: settings.targetRetention,
      });

      setSessionReviewed((c) => c + 1);

      // Re-insert "Again" (1) cards 3 slots later in the current session for immediate reinforcement
      if (rating === 1) {
        setQueueIds((prev) => {
          const next = [...prev];
          const insertPos = Math.min(next.length, cursor + 3);
          next.splice(insertPos, 0, currentItem.id);
          return next;
        });
      }

      setCursor((c) => c + 1);
      setRevealed(false);
      cardStartRef.current = Date.now();
    },
    [currentItem, cursor, effectiveMode, settings.targetRetention, triggerMascot],
  );

  const handleReplayCurrentAudio = useCallback(() => {
    if (!currentItem) return;
    const textToSpeak =
      effectiveMode === 'sentence' || effectiveMode === 'translate' || effectiveMode === 'cloze'
        ? currentItem.exampleCN || currentItem.hanzi
        : currentItem.hanzi;
    speakChinese(textToSpeak, settings.ttsRate);
  }, [currentItem, effectiveMode, settings.ttsRate]);

  // Global Keyboard Navigation: Space, 1-4, R, P, T, W
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isTyping || writerText !== null) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();

      if (key === 'p') {
        e.preventDefault();
        onUpdateSettings({ showPinyin: !settings.showPinyin });
        return;
      }
      if (key === 't') {
        e.preventDefault();
        onUpdateSettings({ showToneColors: !settings.showToneColors });
        return;
      }
      if (key === 'r') {
        e.preventDefault();
        handleReplayCurrentAudio();
        return;
      }
      if (key === 'w' && currentItem) {
        e.preventDefault();
        setWriterText(currentItem.hanzi);
        return;
      }

      if (mode === 'ai_workshop' || mode === 'sprint' || !currentItem) return;

      if (e.code === 'Space') {
        if (effectiveMode === 'vocab' || effectiveMode === 'grammar' || effectiveMode === 'translate') {
          if (!revealed) {
            e.preventDefault();
            setRevealed(true);
            speakChinese(currentItem.hanzi, settings.ttsRate);
          }
        }
        return;
      }

      if (['1', '2', '3', '4'].includes(key)) {
        const allowRating =
          revealed || effectiveMode === 'sentence' || effectiveMode === 'cloze';
        if (allowRating) {
          e.preventDefault();
          void handleRate(Number(key) as FSRSRating);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentItem,
    effectiveMode,
    handleRate,
    handleReplayCurrentAudio,
    mode,
    onUpdateSettings,
    revealed,
    settings.showPinyin,
    settings.showToneColors,
    settings.ttsRate,
    writerText,
  ]);

  return (
    <div className="space-y-4">
      {/* Mode Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {MODE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleModeChange(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-[#C83E37] text-white shadow-xs'
                    : 'border border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{tab.label}</span>
                <span className="md:hidden">{tab.short}</span>
              </button>
            );
          })}
        </div>

        {/* Filter Controls: Category + Content Type + Topic */}
        {mode !== 'ai_workshop' && mode !== 'sprint' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterCategory}
              onChange={(e) => handleFilterChange(e.target.value as Category | 'ALL' | 'RESCUE')}
              aria-label="Lọc cấp độ HSK và bộ thẻ"
              className="cursor-pointer rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
            >
              <option value="ALL">Tất cả bộ thẻ ({allItems.length})</option>
              <option value="RESCUE">
                Danh Sách Cần Giải Cứu ({allItems.filter(isItemWeak).length})
              </option>
              {(Object.keys(CATEGORY_META) as Category[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_META[cat].label}
                </option>
              ))}
            </select>

            <select
              value={contentFilter}
              onChange={(e) => handleContentFilterChange(e.target.value as ContentTypeFilter)}
              aria-label="Lọc loại thẻ học"
              className="cursor-pointer rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
            >
              {CONTENT_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={topicFilter}
              onChange={(e) => handleTopicFilterChange(e.target.value)}
              aria-label="Lọc theo chủ đề"
              className="cursor-pointer rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
            >
              <option value="ALL">🏷️ Tất cả chủ đề</option>
              {availableTopics.map(([topicName, count]) => (
                <option key={topicName} value={topicName}>
                  {topicName} ({count})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Global Study Toolbar */}
      <GlobalStudyToolbar
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onReplayAudio={currentItem ? handleReplayCurrentAudio : undefined}
      />

      {/* Queue Status + Companion Mascot Bar (sits cleanly above card so it never covers Hanzi on mobile) */}
      {mode !== 'ai_workshop' && mode !== 'sprint' && queueIds.length > 0 && currentItem && (
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Thẻ <strong>{Math.min(cursor + 1, queueIds.length)}</strong> / {queueIds.length}
            </span>
            <span>·</span>
            <span>Đã ôn: {sessionReviewed}</span>
            {mode === 'interleaved' && (
              <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                Xen kẽ:{' '}
                {effectiveMode === 'vocab'
                  ? 'Từ vựng'
                  : effectiveMode === 'grammar'
                    ? 'Ngữ pháp / Dễ nhầm'
                    : effectiveMode === 'cloze'
                      ? 'Điền khuyết'
                      : 'Dịch 2 chiều'}
              </span>
            )}
          </div>

          <StudyMascot
            mascotType={settings.mascotType ?? 'cat'}
            mood={mascotMood}
            message={mascotMsg}
            onPat={() => triggerMascot('happy', 'Meo meo / Gâu gâu! Cố lên nhé, bạn giỏi lắm!')}
          />
        </div>
      )}

      {/* Active Mode Renderer */}
      {mode === 'ai_workshop' ? (
        <AIWorkshopMode
          allItems={allItems}
          settings={settings}
          onGoToSettings={onGoToSettings}
        />
      ) : mode === 'sprint' ? (
        <SprintMode
          allItems={allItems}
          settings={settings}
          onGoToWeakness={onGoToWeakness}
        />
      ) : !currentItem ? (
        <div className="paper-card animate-card-in mx-auto max-w-xl rounded-3xl p-8 text-center">
          {queueIds.length > 0 && (settings.mascotType ?? 'cat') !== 'off' ? (
            <div className="mb-4">
              <StudyMascot
                mascotType={settings.mascotType ?? 'cat'}
                mood="celebrate"
                size="celebrate"
                message="Hoan hô! Bạn đã hoàn thành xuất sắc phiên học hôm nay!"
              />
            </div>
          ) : (
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <CheckCircle2 className="h-7 w-7" />
            </div>
          )}
          <h3 className="text-xl font-extrabold text-stone-900 dark:text-stone-100">
            {queueIds.length === 0
              ? 'Không có thẻ nào khớp bộ lọc hiện tại'
              : 'Tuyệt vời! Bạn đã hoàn thành phiên ôn tập!'}
          </h3>
          <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
            {queueIds.length === 0
              ? 'Thử đặt lại bộ lọc cấp độ / loại thẻ / chủ đề để xem thêm thẻ học.'
              : `Bạn vừa hoàn thành ${sessionReviewed} lượt đánh giá chuẩn FSRS-5. Não bộ sẽ củng cố ký ức cực tốt sau giấc ngủ hôm nay!`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => rebuildQueue(mode, filterCategory, contentFilter, topicFilter)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-[#C83E37] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#A82C25]"
            >
              <RotateCcw className="h-4 w-4" />
              Học tiếp lượt mới
            </button>
            {(filterCategory !== 'ALL' || contentFilter !== 'random' || topicFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setFilterCategory('ALL');
                  setContentFilter('random');
                  setTopicFilter('ALL');
                  rebuildQueue(mode, 'ALL', 'random', 'ALL');
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-stone-200 px-5 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200"
              >
                <FileText className="h-4 w-4" />
                Đặt lại toàn bộ bộ lọc
              </button>
            )}
          </div>
        </div>
      ) : effectiveMode === 'vocab' ? (
        <VocabStudyMode
          key={`${currentItem.id}-${cursor}`}
          item={currentItem}
          allItems={allItems}
          settings={settings}
          revealed={revealed}
          onReveal={() => {
            setRevealed(true);
            speakChinese(currentItem.hanzi, settings.ttsRate);
          }}
          onRate={handleRate}
          onOpenWriter={(txt) => setWriterText(txt)}
        />
      ) : effectiveMode === 'grammar' ? (
        <GrammarConfusableMode
          key={`${currentItem.id}-${cursor}`}
          item={currentItem}
          settings={settings}
          revealed={revealed}
          onReveal={() => setRevealed(true)}
          onRate={handleRate}
          onOpenWriter={(txt) => setWriterText(txt)}
        />
      ) : effectiveMode === 'sentence' ? (
        <SentenceMinerMode
          key={`${currentItem.id}-${cursor}`}
          item={currentItem}
          allItems={allItems}
          settings={settings}
          onRate={handleRate}
          onNextWithoutRate={() => setCursor((c) => c + 1)}
          onMascotReact={triggerMascot}
        />
      ) : effectiveMode === 'cloze' ? (
        <ClozeStudyMode
          key={`${currentItem.id}-${cursor}`}
          item={currentItem}
          settings={settings}
          onRate={handleRate}
          onMascotReact={triggerMascot}
        />
      ) : (
        <TranslateStudyMode
          key={`${currentItem.id}-${cursor}`}
          item={currentItem}
          cardIndex={cursor}
          settings={settings}
          revealed={revealed}
          onReveal={() => setRevealed(true)}
          onRate={handleRate}
        />
      )}

      {/* HanziWriter Modal */}
      <HanziWriterModal
        key={writerText ?? 'closed'}
        text={writerText ?? ''}
        isOpen={writerText !== null}
        ttsRate={settings.ttsRate}
        onClose={() => setWriterText(null)}
      />
    </div>
  );
}
