import {
  AlertCircle,
  BookPlus,
  CheckCircle2,
  Loader2,
  Pencil,
  PenTool,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getAutoPinyin } from '../../lib/chineseUtils';
import {
  addCustomStudyItem,
  bulkPutStudyItems,
  deleteStudyItem,
  flagItemForRescue,
  updateStudyItem,
} from '../../lib/db';
import { classifyTopicsBatchWithAI } from '../../lib/geminiService';
import { getRetrievability, getStateLabelVI, isItemWeak } from '../../lib/fsrsEngine';
import { speakChinese } from '../../lib/speech';
import {
  CATEGORY_META,
  ITEM_TYPE_LABELS,
  POS_OPTIONS,
  STANDARD_TOPICS,
  type AppSettings,
  type Category,
  type ItemType,
  type StudyItem,
} from '../../types/schema';
import { HanziText } from '../shared/HanziText';
import { HanziWriterModal } from '../shared/HanziWriterModal';

interface DeckBrowserViewProps {
  items: StudyItem[];
  settings: AppSettings;
  onGoToSettings: () => void;
}

interface CardFormState {
  hanzi: string;
  pinyin: string;
  hanViet: string;
  pos: string;
  topic: string;
  meaning: string;
  category: Category;
  type: ItemType;
  subTag: string;
  collocation: string;
  exampleCN: string;
  exampleVI: string;
}

const EMPTY_FORM: CardFormState = {
  hanzi: '',
  pinyin: '',
  hanViet: '',
  pos: '',
  topic: '',
  meaning: '',
  category: 'HSK4',
  type: 'vocab',
  subTag: 'Tự thêm',
  collocation: '',
  exampleCN: '',
  exampleVI: '',
};

export function DeckBrowserView({ items, settings, onGoToSettings }: DeckBrowserViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'ALL'>('ALL');
  const [typeFilter, setTypeFilter] = useState<ItemType | 'ALL'>('ALL');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [writerText, setWriterText] = useState<string | null>(null);

  // Add / Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StudyItem | null>(null);
  const [form, setForm] = useState<CardFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  // AI Topic Tagging State
  const [taggingBusy, setTaggingBusy] = useState(false);
  const [tagProgress, setTagProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [tagNotice, setTagNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const topicStats = useMemo(() => {
    const counts = new Map<string, number>();
    let untagged = 0;
    for (const item of items) {
      if (item.topic?.trim()) {
        const t = item.topic.trim();
        counts.set(t, (counts.get(t) ?? 0) + 1);
      } else {
        untagged++;
      }
    }
    return {
      list: Array.from(counts.entries()).sort((a, b) => b[1] - a[1]),
      untagged,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
      if (topicFilter === '__UNTAGGED__') {
        if (item.topic?.trim()) return false;
      } else if (topicFilter !== 'ALL') {
        if ((item.topic?.trim() || '') !== topicFilter) return false;
      }
      if (!q) return true;
      return (
        item.hanzi.toLowerCase().includes(q) ||
        item.pinyin.toLowerCase().includes(q) ||
        (item.hanViet?.toLowerCase().includes(q) ?? false) ||
        (item.pos?.toLowerCase().includes(q) ?? false) ||
        (item.topic?.toLowerCase().includes(q) ?? false) ||
        item.meaning.toLowerCase().includes(q) ||
        item.subTag.toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, typeFilter, topicFilter]);

  const openAddModal = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: StudyItem) => {
    setEditingItem(item);
    setForm({
      hanzi: item.hanzi,
      pinyin: item.pinyin,
      hanViet: item.hanViet ?? '',
      pos: item.pos ?? '',
      topic: item.topic ?? '',
      meaning: item.meaning,
      category: item.category,
      type: item.type,
      subTag: item.subTag,
      collocation: item.collocation ?? '',
      exampleCN: item.exampleCN,
      exampleVI: item.exampleVI,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.hanzi.trim() || !form.meaning.trim()) {
      setFormError('Vui lòng nhập tối thiểu Chữ Hán và Nghĩa tiếng Việt.');
      return;
    }
    setFormError(null);

    if (editingItem) {
      await updateStudyItem({
        ...editingItem,
        hanzi: form.hanzi.trim(),
        pinyin: form.pinyin.trim() || getAutoPinyin(form.hanzi.trim()),
        hanViet: form.hanViet.trim() || undefined,
        pos: form.pos.trim() || undefined,
        topic: form.topic.trim() || undefined,
        meaning: form.meaning.trim(),
        category: form.category,
        type: form.type,
        subTag: form.subTag.trim() || 'Tự thêm',
        collocation: form.collocation.trim() || undefined,
        exampleCN: form.exampleCN.trim(),
        exampleVI: form.exampleVI.trim(),
      });
      setModalOpen(false);
      return;
    }

    const { created } = await addCustomStudyItem({
      hanzi: form.hanzi.trim(),
      pinyin: form.pinyin.trim() || getAutoPinyin(form.hanzi.trim()),
      hanViet: form.hanViet.trim() || undefined,
      pos: form.pos.trim() || undefined,
      topic: form.topic.trim() || undefined,
      meaning: form.meaning.trim(),
      category: form.category,
      type: form.type,
      subTag: form.subTag.trim() || 'Tự thêm',
      collocation: form.collocation.trim() || undefined,
      exampleCN: form.exampleCN.trim(),
      exampleVI: form.exampleVI.trim(),
      source: 'manual',
    });

    if (!created) {
      setFormError(`Từ "${form.hanzi.trim()}" đã tồn tại trong kho thẻ của bạn.`);
      return;
    }

    setModalOpen(false);
  };

  const handleRunAITopicTagging = async (reclassifyAll: boolean) => {
    if (!settings.geminiApiKey.trim()) {
      setTagNotice({
        type: 'err',
        text: 'Bạn chưa nhập Gemini API Key. Hãy vào mục Cài đặt để nhập khóa miễn phí trước khi phân loại bằng AI.',
      });
      onGoToSettings();
      return;
    }

    const targets = reclassifyAll
      ? items
      : items.filter((i) => !i.topic?.trim() || !i.pos?.trim());

    if (targets.length === 0) {
      setTagNotice({
        type: 'ok',
        text: 'Tất cả thẻ trong kho đã có đầy đủ Chủ đề & Từ loại! Bạn có thể bấm "Phân loại lại toàn bộ" nếu muốn AI quét lại.',
      });
      return;
    }

    setTaggingBusy(true);
    setTagNotice(null);
    setTagProgress({ done: 0, total: targets.length });

    try {
      const tagged = await classifyTopicsBatchWithAI({
        apiKey: settings.geminiApiKey,
        items: targets.map((t) => ({
          id: t.id,
          hanzi: t.hanzi,
          meaning: t.meaning,
          type: t.type,
          pos: t.pos,
        })),
        onProgress: (done, total) => setTagProgress({ done, total }),
      });

      const byId = new Map(tagged.map((r) => [r.id, r]));
      const updatedItems: StudyItem[] = [];
      const now = Date.now();

      for (const orig of targets) {
        const hit = byId.get(orig.id);
        if (!hit) continue;
        updatedItems.push({
          ...orig,
          topic: hit.topic || orig.topic,
          pos: orig.pos?.trim() || hit.pos || orig.pos,
          updatedAt: now,
        });
      }

      if (updatedItems.length > 0) {
        await bulkPutStudyItems(updatedItems);
      }

      setTagNotice({
        type: 'ok',
        text: `🏷️ AI đã phân loại Chủ đề & Từ loại thành công cho ${updatedItems.length} thẻ!`,
      });
    } catch (err) {
      setTagNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lỗi khi gọi Gemini AI phân loại chủ đề.',
      });
    } finally {
      setTaggingBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            Kho Thẻ & Từ Điển Cá Nhân
          </h1>
          <p className="text-xs text-stone-500">
            Hiển thị {filtered.length} / {items.length} mục học liệu (hỗ trợ IndexedDB 10.000+ thẻ)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={taggingBusy}
            onClick={() => void handleRunAITopicTagging(topicStats.untagged === 0)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 shadow-2xs transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
            title={
              topicStats.untagged > 0
                ? `Tự động gắn Chủ đề & Từ loại cho ${topicStats.untagged} thẻ chưa gắn`
                : 'Quét và phân loại lại Chủ đề toàn bộ kho thẻ bằng Gemini AI'
            }
          >
            {taggingBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {taggingBusy
              ? `AI đang gắn chủ đề (${tagProgress.done}/${tagProgress.total})...`
              : topicStats.untagged > 0
                ? `🏷️ AI Phân loại Chủ đề (${topicStats.untagged} thẻ trống)`
                : '🏷️ AI Phân loại Chủ đề'}
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#C83E37] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#A82C25]"
          >
            <BookPlus className="h-4 w-4" />
            Thêm thẻ mới
          </button>
        </div>
      </div>

      {/* AI Topic Tagging Progress & Status */}
      {taggingBusy && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
          <div
            className="h-full rounded-full bg-amber-500 transition-all"
            style={{
              width: `${
                tagProgress.total > 0
                  ? Math.round((tagProgress.done / tagProgress.total) * 100)
                  : 0
              }%`,
            }}
          />
        </div>
      )}

      {tagNotice && (
        <div
          className={`flex items-center gap-2 rounded-2xl border p-3.5 text-xs font-semibold ${
            tagNotice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300'
          }`}
        >
          {tagNotice.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{tagNotice.text}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="paper-card flex flex-wrap items-center gap-2.5 rounded-2xl p-3.5">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm Chữ Hán, Pinyin, Hán-Việt, từ loại, chủ đề, nghĩa..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pr-3 pl-9 text-xs text-stone-900 focus:border-[#C83E37] focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as Category | 'ALL')}
          aria-label="Lọc danh mục"
          className="cursor-pointer rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
        >
          <option value="ALL">Tất cả cấp độ</option>
          {(Object.keys(CATEGORY_META) as Category[]).map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_META[cat].label}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as ItemType | 'ALL')}
          aria-label="Lọc loại thẻ"
          className="cursor-pointer rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
        >
          <option value="ALL">Tất cả loại thẻ</option>
          {(Object.keys(ITEM_TYPE_LABELS) as ItemType[]).map((t) => (
            <option key={t} value={t}>
              {ITEM_TYPE_LABELS[t]}
            </option>
          ))}
        </select>

        <select
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          aria-label="Lọc theo chủ đề"
          className="cursor-pointer rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
        >
          <option value="ALL">🏷️ Tất cả chủ đề</option>
          {topicStats.list.map(([topicName, count]) => (
            <option key={topicName} value={topicName}>
              {topicName} ({count})
            </option>
          ))}
          {topicStats.untagged > 0 && (
            <option value="__UNTAGGED__">Chưa gắn chủ đề ({topicStats.untagged})</option>
          )}
        </select>
      </div>

      {/* Cards List */}
      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((item) => {
          const catMeta = CATEGORY_META[item.category];
          const weak = isItemWeak(item);
          const retrievability = Math.round(getRetrievability(item.fsrs) * 100);

          return (
            <article
              key={item.id}
              className="paper-card flex flex-col justify-between rounded-2xl p-4 transition hover:border-stone-300 dark:hover:border-stone-700"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <HanziText
                        text={item.hanzi}
                        showToneColors={settings.showToneColors}
                        className="text-2xl font-bold"
                      />
                      <span className="text-xs font-medium text-stone-500">{item.pinyin}</span>
                      {settings.showHanViet && item.hanViet && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                          {item.hanViet}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-stone-800 dark:text-stone-200">
                      {item.meaning}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => speakChinese(item.hanzi, settings.ttsRate)}
                      className="cursor-pointer rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-[#C83E37] dark:hover:bg-stone-800"
                      title="Nghe phát âm"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setWriterText(item.hanzi)}
                      className="cursor-pointer rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-emerald-600 dark:hover:bg-stone-800"
                      title="Luyện viết HanziWriter"
                    >
                      <PenTool className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="cursor-pointer rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-sky-600 dark:hover:bg-stone-800"
                      title="Chỉnh sửa thẻ (Từ loại / Chủ đề / Nghĩa)"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void flagItemForRescue(item.id, !weak)}
                      className={`cursor-pointer rounded-lg p-1.5 transition ${
                        weak
                          ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
                          : 'text-stone-400 hover:bg-stone-100 hover:text-rose-600 dark:hover:bg-stone-800'
                      }`}
                      title={weak ? 'Bỏ đánh dấu Giải cứu' : 'Đưa vào Danh Sách Giải Cứu'}
                    >
                      <ShieldAlert className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa thẻ "${item.hanzi}" khỏi kho học tập?`)) {
                          void deleteStudyItem(item.id);
                        }
                      }}
                      className="cursor-pointer rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      title="Xóa thẻ"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {item.exampleCN && (
                  <div className="mt-2.5 rounded-xl bg-stone-50/80 px-3 py-2 text-xs dark:bg-stone-800/50">
                    <p className="font-hanzi text-stone-800 dark:text-stone-200">{item.exampleCN}</p>
                    <p className="mt-0.5 text-stone-500 dark:text-stone-400">{item.exampleVI}</p>
                  </div>
                )}
              </div>

              {/* Footer badges: Category + POS + Topic + SubTag + FSRS State */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 text-[11px] dark:border-stone-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-md px-2 py-0.5 font-bold text-white"
                    style={{ backgroundColor: catMeta.color }}
                  >
                    {catMeta.shortLabel}
                  </span>
                  {item.pos && (
                    <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 font-bold text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300">
                      {item.pos}
                    </span>
                  )}
                  {item.topic && (
                    <span className="rounded-md border border-teal-200/80 bg-teal-50/70 px-2 py-0.5 font-semibold text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300">
                      🏷️ {item.topic}
                    </span>
                  )}
                  <span className="rounded-md bg-stone-100 px-2 py-0.5 font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                    {item.subTag}
                  </span>
                  {item.source === 'mined' && (
                    <span className="rounded-md bg-sky-100 px-1.5 py-0.5 font-bold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                      Đào từ
                    </span>
                  )}
                </div>

                <span className="font-medium text-stone-500">
                  {getStateLabelVI(item.fsrs.state)}
                  {item.fsrs.reps > 0 ? ` · Nhớ ${retrievability}%` : ''}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {/* Add / Edit Card Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="paper-card animate-card-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3 dark:border-stone-800">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                {editingItem ? `Chỉnh sửa thẻ: ${editingItem.hanzi}` : 'Thêm thẻ học mới thủ công'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="cursor-pointer rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCard} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Chữ Hán *</label>
                  <input
                    required
                    value={form.hanzi}
                    onChange={(e) => setForm((f) => ({ ...f, hanzi: e.target.value }))}
                    placeholder="Ví dụ: 循序渐进"
                    className="font-hanzi w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">
                    Pinyin (bỏ trống sẽ tự tạo)
                  </label>
                  <input
                    value={form.pinyin}
                    onChange={(e) => setForm((f) => ({ ...f, pinyin: e.target.value }))}
                    placeholder={form.hanzi ? getAutoPinyin(form.hanzi) : 'xúnxù jiànjìn'}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Từ loại (Part of Speech)</label>
                  <input
                    list="hanziflow-pos-list"
                    value={form.pos}
                    onChange={(e) => setForm((f) => ({ ...f, pos: e.target.value }))}
                    placeholder="Động từ, Danh từ, Tính từ, Thành ngữ..."
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                  <datalist id="hanziflow-pos-list">
                    {POS_OPTIONS.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block font-semibold">Chủ đề thực tế (Topic)</label>
                  <input
                    list="hanziflow-topic-list"
                    value={form.topic}
                    onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
                    placeholder="Công việc & Kinh doanh, Đời sống..."
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                  <datalist id="hanziflow-topic-list">
                    {STANDARD_TOPICS.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Âm Hán-Việt</label>
                  <input
                    value={form.hanViet}
                    onChange={(e) => setForm((f) => ({ ...f, hanViet: e.target.value }))}
                    placeholder="Tuần tự tiệm tiến"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Nghĩa tiếng Việt *</label>
                  <input
                    required
                    value={form.meaning}
                    onChange={(e) => setForm((f) => ({ ...f, meaning: e.target.value }))}
                    placeholder="Tiến từng bước theo trình tự"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold">Cấp độ / Bộ thẻ</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, category: e.target.value as Category }))
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 dark:border-stone-700 dark:bg-stone-900"
                  >
                    {(Object.keys(CATEGORY_META) as Category[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_META[cat].shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Loại thẻ</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as ItemType }))}
                    className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 dark:border-stone-700 dark:bg-stone-900"
                  >
                    {(Object.keys(ITEM_TYPE_LABELS) as ItemType[]).map((t) => (
                      <option key={t} value={t}>
                        {ITEM_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Nhãn phụ</label>
                  <input
                    value={form.subTag}
                    onChange={(e) => setForm((f) => ({ ...f, subTag: e.target.value }))}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">Cụm từ cố định (Collocation)</label>
                <input
                  value={form.collocation}
                  onChange={(e) => setForm((f) => ({ ...f, collocation: e.target.value }))}
                  placeholder="循序渐进地学习 / 循序渐进的过程"
                  className="font-hanzi w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">Câu ví dụ tiếng Trung</label>
                <input
                  value={form.exampleCN}
                  onChange={(e) => setForm((f) => ({ ...f, exampleCN: e.target.value }))}
                  placeholder="语言学习应当循序渐进。"
                  className="font-hanzi w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">Dịch câu ví dụ (Tiếng Việt)</label>
                <input
                  value={form.exampleVI}
                  onChange={(e) => setForm((f) => ({ ...f, exampleVI: e.target.value }))}
                  placeholder="Học ngoại ngữ nên tiến từng bước theo trình tự."
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>

              {formError && <p className="font-semibold text-rose-600">{formError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="cursor-pointer rounded-xl border border-stone-200 px-4 py-2 font-semibold text-stone-600 dark:border-stone-700 dark:text-stone-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#C83E37] px-5 py-2 font-bold text-white hover:bg-[#A82C25]"
                >
                  {editingItem ? 'Lưu thay đổi' : 'Lưu vào kho FSRS'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <HanziWriterModal
        text={writerText ?? ''}
        isOpen={writerText !== null}
        ttsRate={settings.ttsRate}
        onClose={() => setWriterText(null)}
      />
    </div>
  );
}
