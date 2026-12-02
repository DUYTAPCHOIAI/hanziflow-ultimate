import {
  BookPlus,
  PenTool,
  Search,
  ShieldAlert,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getAutoPinyin } from '../../lib/chineseUtils';
import { addCustomStudyItem, deleteStudyItem, flagItemForRescue } from '../../lib/db';
import { getRetrievability, getStateLabelVI, isItemWeak } from '../../lib/fsrsEngine';
import { speakChinese } from '../../lib/speech';
import {
  CATEGORY_META,
  ITEM_TYPE_LABELS,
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
}

export function DeckBrowserView({ items, settings }: DeckBrowserViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'ALL'>('ALL');
  const [typeFilter, setTypeFilter] = useState<ItemType | 'ALL'>('ALL');
  const [writerText, setWriterText] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add Form State
  const [newHanzi, setNewHanzi] = useState('');
  const [newPinyin, setNewPinyin] = useState('');
  const [newHanViet, setNewHanViet] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newCategory, setNewCategory] = useState<Category>('HSK4');
  const [newType, setNewType] = useState<ItemType>('vocab');
  const [newSubTag, setNewSubTag] = useState('Tự thêm');
  const [newCollocation, setNewCollocation] = useState('');
  const [newExampleCN, setNewExampleCN] = useState('');
  const [newExampleVI, setNewExampleVI] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
      if (!q) return true;
      return (
        item.hanzi.toLowerCase().includes(q) ||
        item.pinyin.toLowerCase().includes(q) ||
        (item.hanViet?.toLowerCase().includes(q) ?? false) ||
        item.meaning.toLowerCase().includes(q) ||
        item.subTag.toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, typeFilter]);

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHanzi.trim() || !newMeaning.trim()) {
      setAddError('Vui lòng nhập tối thiểu Chữ Hán và Nghĩa tiếng Việt.');
      return;
    }
    setAddError(null);

    const { created } = await addCustomStudyItem({
      hanzi: newHanzi.trim(),
      pinyin: newPinyin.trim() || getAutoPinyin(newHanzi.trim()),
      hanViet: newHanViet.trim() || undefined,
      meaning: newMeaning.trim(),
      category: newCategory,
      type: newType,
      subTag: newSubTag.trim() || 'Tự thêm',
      collocation: newCollocation.trim() || undefined,
      exampleCN: newExampleCN.trim(),
      exampleVI: newExampleVI.trim(),
      source: 'manual',
    });

    if (!created) {
      setAddError(`Từ "${newHanzi.trim()}" đã tồn tại trong kho thẻ của bạn.`);
      return;
    }

    setNewHanzi('');
    setNewPinyin('');
    setNewHanViet('');
    setNewMeaning('');
    setNewCollocation('');
    setNewExampleCN('');
    setNewExampleVI('');
    setShowAddModal(false);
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

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#C83E37] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#A82C25]"
        >
          <BookPlus className="h-4 w-4" />
          Thêm thẻ mới
        </button>
      </div>

      {/* Filter Bar */}
      <div className="paper-card flex flex-wrap items-center gap-2.5 rounded-2xl p-3.5">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm Chữ Hán, Pinyin, Hán-Việt, nghĩa..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pr-3 pl-9 text-xs text-stone-900 focus:border-[#C83E37] focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as Category | 'ALL')}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
        >
          <option value="ALL">Tất cả danh mục</option>
          {(Object.keys(CATEGORY_META) as Category[]).map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_META[cat].label}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as ItemType | 'ALL')}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
        >
          <option value="ALL">Tất cả loại thẻ</option>
          {(Object.keys(ITEM_TYPE_LABELS) as ItemType[]).map((t) => (
            <option key={t} value={t}>
              {ITEM_TYPE_LABELS[t]}
            </option>
          ))}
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
                      className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-[#C83E37] dark:hover:bg-stone-800"
                      title="Nghe phát âm"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setWriterText(item.hanzi)}
                      className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-emerald-600 dark:hover:bg-stone-800"
                      title="Luyện viết HanziWriter"
                    >
                      <PenTool className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void flagItemForRescue(item.id, !weak)}
                      className={`rounded-lg p-1.5 transition ${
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
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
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

              {/* Footer badges */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 text-[11px] dark:border-stone-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-md px-2 py-0.5 font-bold text-white"
                    style={{ backgroundColor: catMeta.color }}
                  >
                    {catMeta.shortLabel}
                  </span>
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

      {/* Add Card Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="paper-card animate-card-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3 dark:border-stone-800">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Thêm thẻ học mới thủ công
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddCard} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Chữ Hán *</label>
                  <input
                    required
                    value={newHanzi}
                    onChange={(e) => setNewHanzi(e.target.value)}
                    placeholder="Ví dụ: 循序渐进"
                    className="font-hanzi w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">
                    Pinyin (bỏ trống sẽ tự tạo)
                  </label>
                  <input
                    value={newPinyin}
                    onChange={(e) => setNewPinyin(e.target.value)}
                    placeholder={newHanzi ? getAutoPinyin(newHanzi) : 'xúnxù jiànjìn'}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Âm Hán-Việt</label>
                  <input
                    value={newHanViet}
                    onChange={(e) => setNewHanViet(e.target.value)}
                    placeholder="Tuần tự tiệm tiến"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Nghĩa tiếng Việt *</label>
                  <input
                    required
                    value={newMeaning}
                    onChange={(e) => setNewMeaning(e.target.value)}
                    placeholder="Tiến từng bước theo trình tự"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold">Danh mục</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as Category)}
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
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as ItemType)}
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
                  <label className="mb-1 block font-semibold">Nhãn chủ đề</label>
                  <input
                    value={newSubTag}
                    onChange={(e) => setNewSubTag(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">Cụm từ cố định (Collocation)</label>
                <input
                  value={newCollocation}
                  onChange={(e) => setNewCollocation(e.target.value)}
                  placeholder="循序渐进地学习 / 循序渐进的过程"
                  className="font-hanzi w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">Câu ví dụ tiếng Trung</label>
                <input
                  value={newExampleCN}
                  onChange={(e) => setNewExampleCN(e.target.value)}
                  placeholder="语言学习应当循序渐进。"
                  className="font-hanzi w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">Dịch câu ví dụ (Tiếng Việt)</label>
                <input
                  value={newExampleVI}
                  onChange={(e) => setNewExampleVI(e.target.value)}
                  placeholder="Học ngoại ngữ nên tiến từng bước theo trình tự."
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>

              {addError && <p className="font-semibold text-rose-600">{addError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-stone-200 px-4 py-2 font-semibold text-stone-600 dark:border-stone-700 dark:text-stone-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#C83E37] px-5 py-2 font-bold text-white hover:bg-[#A82C25]"
                >
                  Lưu vào kho FSRS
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
