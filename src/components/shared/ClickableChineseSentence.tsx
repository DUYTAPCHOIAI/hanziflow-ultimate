import { Check, Loader2, PlusCircle, Sparkles, Volume2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getAutoPinyin, segmentChineseSentence } from '../../lib/chineseUtils';
import { addCustomStudyItem } from '../../lib/db';
import { lookupMinedWordWithAI, type QuickLookupResult } from '../../lib/geminiService';
import { speakChinese } from '../../lib/speech';
import type { AppSettings, Category, StudyItem } from '../../types/schema';
import { HanziText } from './HanziText';

interface ClickableChineseSentenceProps {
  sentence: string;
  translationVI: string;
  category: Category;
  allItems: StudyItem[];
  settings: AppSettings;
  size?: 'md' | 'lg';
}

/**
 * Interactive Intl.Segmenter('zh-CN') clickable word renderer for 1-Click Sentence Mining.
 * Every segmented Chinese word is an explicit <button type="button"> with cursor-pointer,
 * instant TTS audio, local DB dictionary lookup, optional AI lookup, and 1-Click Save to FSRS.
 */
export function ClickableChineseSentence({
  sentence,
  translationVI,
  category,
  allItems,
  settings,
  size = 'lg',
}: ClickableChineseSentenceProps) {
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [aiLookup, setAiLookup] = useState<QuickLookupResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [manualMeaning, setManualMeaning] = useState('');
  const [minedStatus, setMinedStatus] = useState<string | null>(null);

  const segmented = useMemo(() => segmentChineseSentence(sentence), [sentence]);

  const localDict = useMemo(() => {
    const map = new Map<string, StudyItem>();
    for (const it of allItems) {
      map.set(it.hanzi.trim(), it);
    }
    return map;
  }, [allItems]);

  const localMatch = selectedWord ? localDict.get(selectedWord) : undefined;

  const handleSelectToken = (word: string) => {
    setSelectedWord(word);
    setAiLookup(null);
    setAiError(null);
    setManualMeaning('');
    setMinedStatus(null);
    speakChinese(word, settings.ttsRate);
  };

  const handleLookupWithAI = async () => {
    if (!selectedWord) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await lookupMinedWordWithAI(settings.geminiApiKey, selectedWord, sentence);
      setAiLookup(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Lỗi tra cứu AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleMineWordToFSRS = async () => {
    if (!selectedWord) return;
    const py = aiLookup?.pinyin || localMatch?.pinyin || getAutoPinyin(selectedWord);
    const meaning =
      aiLookup?.meaning ||
      manualMeaning.trim() ||
      localMatch?.meaning ||
      `Từ trích xuất từ câu: "${translationVI}"`;

    const { created } = await addCustomStudyItem({
      hanzi: selectedWord,
      pinyin: py,
      hanViet: aiLookup?.hanViet || localMatch?.hanViet,
      pos: aiLookup?.pos || localMatch?.pos,
      topic: localMatch?.topic,
      meaning,
      category,
      type: 'vocab',
      subTag: 'Sentence Mining',
      collocation: aiLookup?.collocation || localMatch?.collocation,
      exampleCN: sentence,
      exampleVI: translationVI,
      source: 'mined',
    });

    setMinedStatus(
      created
        ? `Đã lưu "${selectedWord}" vào kho FSRS để ôn tập!`
        : `"${selectedWord}" đã có sẵn trong kho FSRS của bạn.`,
    );
  };

  return (
    <div className="space-y-3">
      {/* Clickable Segmented Tokens */}
      <div
        className={`relative z-10 flex flex-wrap items-end gap-x-1 gap-y-2 leading-loose ${
          size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl'
        }`}
      >
        {segmented.map((tok, i) => {
          if (!tok.isHanzi) {
            return (
              <span key={i} className="font-hanzi select-none text-stone-500">
                {tok.segment}
              </span>
            );
          }

          const isSelected = selectedWord === tok.segment;
          const isInDeck = localDict.has(tok.segment);

          return (
            <button
              key={`${i}-${tok.segment}`}
              type="button"
              onClick={() => handleSelectToken(tok.segment)}
              aria-pressed={isSelected}
              title={`Bấm để phát âm & tra từ "${tok.segment}"`}
              className={`relative z-10 cursor-pointer rounded-xl border-b-2 px-1.5 py-0.5 transition active:scale-95 ${
                isSelected
                  ? 'border-[#C83E37] bg-[#C83E37] text-white shadow-xs'
                  : isInDeck
                    ? 'border-emerald-300/80 bg-emerald-50/80 hover:border-emerald-500 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60'
                    : 'border-dotted border-stone-300 hover:border-[#C83E37] hover:bg-rose-100/80 dark:border-stone-600 dark:hover:bg-rose-950/50'
              }`}
            >
              <span className="pointer-events-none">
                <HanziText
                  text={tok.segment}
                  showToneColors={settings.showToneColors && !isSelected}
                  showRubyPinyin={settings.showPinyin}
                />
              </span>
            </button>
          );
        })}
      </div>

      {/* Instant Lookup & 1-Click Save Popover Card */}
      {selectedWord && (
        <div className="animate-card-in relative z-20 rounded-2xl border border-rose-200/90 bg-white p-4 text-left shadow-md dark:border-rose-900/60 dark:bg-stone-900">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-hanzi text-2xl font-bold text-stone-900 dark:text-stone-100">
                  {selectedWord}
                </span>
                <span className="text-sm font-semibold text-[#C83E37] dark:text-rose-400">
                  {aiLookup?.pinyin || localMatch?.pinyin || getAutoPinyin(selectedWord)}
                </span>
                {(aiLookup?.pos || localMatch?.pos) && (
                  <span className="rounded-md bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-800 dark:bg-sky-950/50 dark:text-sky-300">
                    {aiLookup?.pos || localMatch?.pos}
                  </span>
                )}
                {(aiLookup?.hanViet || localMatch?.hanViet) && (
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                    {aiLookup?.hanViet || localMatch?.hanViet}
                  </span>
                )}
              </div>

              {localMatch ? (
                <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                  <span className="mr-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    CÓ TRONG KHO
                  </span>
                  {localMatch.meaning}
                </p>
              ) : aiLookup ? (
                <div className="mt-1.5 space-y-1 text-sm text-stone-700 dark:text-stone-300">
                  <p className="font-medium">{aiLookup.meaning}</p>
                  {aiLookup.collocation && (
                    <p className="text-xs text-stone-500">Cụm từ: {aiLookup.collocation}</p>
                  )}
                </div>
              ) : (
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={manualMeaning}
                    onChange={(e) => setManualMeaning(e.target.value)}
                    placeholder="Nhập nghĩa ngắn (hoặc bấm Tra AI)..."
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs focus:border-[#C83E37] focus:outline-none sm:w-64 dark:border-stone-700 dark:bg-stone-800"
                  />
                  <button
                    type="button"
                    onClick={() => void handleLookupWithAI()}
                    disabled={aiLoading}
                    className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                  >
                    {aiLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    Tra nghĩa bằng AI
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedWord(null)}
              className="cursor-pointer rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
              title="Đóng tra cứu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {aiError && (
            <p className="mb-2 text-xs text-rose-600 dark:text-rose-400">{aiError}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-stone-800">
            {minedStatus ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <Check className="h-4 w-4" />
                {minedStatus}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void handleMineWordToFSRS()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#C83E37] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#A82C25]"
              >
                <PlusCircle className="h-4 w-4" />
                1-Click Lưu vào kho FSRS
              </button>
            )}

            <button
              type="button"
              onClick={() => speakChinese(selectedWord, settings.ttsRate)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-900 dark:hover:text-stone-200"
            >
              <Volume2 className="h-3.5 w-3.5" /> Đọc lại ({settings.ttsRate}x)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
