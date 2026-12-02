import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  addCustomStudyItem,
  bulkPutStudyItems,
  exportFullBackupJSON,
  importFullBackupJSON,
} from '../../lib/db';
import {
  classifyTopicsBatchWithAI,
  enrichVocabBatchWithAI,
} from '../../lib/geminiService';
import {
  downloadCSVTemplate,
  downloadExcelTemplate,
  exportItemsToCSV,
  parseImportFile,
  parsePastedTabularText,
  type ImportRowPreview,
} from '../../lib/importExport';
import type { BackupPayload } from '../../lib/syncAdapter';
import type { AppSettings, StudyItem } from '../../types/schema';

interface DataManagerViewProps {
  items: StudyItem[];
  settings: AppSettings;
  onGoToSettings: () => void;
}

export function DataManagerView({ items, settings, onGoToSettings }: DataManagerViewProps) {
  const [pasteText, setPasteText] = useState('');
  const [previewRows, setPreviewRows] = useState<ImportRowPreview[]>([]);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  // AI Batch Enrichment state
  const [enriching, setEnriching] = useState(false);
  const [enrichProgress, setEnrichProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });

  // Status banner
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [importing, setImporting] = useState(false);

  // JSON Restore mode
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');

  // Copy-Text Export Modal (fallback for sandboxed browsers that block downloads)
  const [exportModal, setExportModal] = useState<{
    title: string;
    filename: string;
    content: string;
    mimeType: string;
  } | null>(null);
  const [copiedModal, setCopiedModal] = useState(false);
  const exportTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const existingHanziSet = useMemo(
    () => new Set(items.map((i) => i.hanzi.trim())),
    [items],
  );

  const handleFile = async (file: File) => {
    setStatusMsg(null);
    try {
      const parsed = await parseImportFile(file, existingHanziSet);
      if (parsed.length === 0) {
        setStatusMsg({
          type: 'err',
          text: 'Không tìm thấy dòng hợp lệ nào trong file. Hãy kiểm tra lại cột "Hanzi".',
        });
        return;
      }
      setPreviewRows(parsed);
      setStatusMsg({
        type: 'ok',
        text: `Đã đọc ${parsed.length} dòng từ "${file.name}". Kiểm tra bảng xem trước bên dưới rồi bấm Nhập vào kho.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: `Lỗi đọc file: ${err instanceof Error ? err.message : 'Không xác định'}`,
      });
    }
  };

  const handleParsePaste = () => {
    setStatusMsg(null);
    const parsed = parsePastedTabularText(pasteText, existingHanziSet);
    if (parsed.length === 0) {
      setStatusMsg({
        type: 'err',
        text: 'Không đọc được dữ liệu dán vào. Hãy copy trực tiếp các dòng từ Excel hoặc Google Sheets.',
      });
      return;
    }
    setPreviewRows(parsed);
    setStatusMsg({
      type: 'ok',
      text: `Đã phân tích ${parsed.length} dòng từ bảng dán.`,
    });
  };

  const rowsNeedingAI = useMemo(
    () =>
      previewRows.filter(
        (r) => (!skipDuplicates || !r.isDuplicate) && r.needsEnrichment,
      ),
    [previewRows, skipDuplicates],
  );

  // AI Topic Tagging for existing DB cards
  const [topicTagging, setTopicTagging] = useState(false);
  const [topicProgress, setTopicProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });

  const untaggedItems = useMemo(
    () => items.filter((i) => !i.topic?.trim() || !i.pos?.trim()),
    [items],
  );

  const handleBulkAITopicTagging = async (reclassifyAll: boolean) => {
    if (!settings.geminiApiKey.trim()) {
      onGoToSettings();
      return;
    }
    const targets = reclassifyAll ? items : untaggedItems;
    if (targets.length === 0) {
      setStatusMsg({
        type: 'ok',
        text: 'Toàn bộ thẻ trong kho đã có đầy đủ Chủ đề & Từ loại!',
      });
      return;
    }
    setTopicTagging(true);
    setStatusMsg(null);
    setTopicProgress({ done: 0, total: targets.length });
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
        onProgress: (done, total) => setTopicProgress({ done, total }),
      });
      const byId = new Map(tagged.map((r) => [r.id, r]));
      const now = Date.now();
      const toSave: StudyItem[] = [];
      for (const orig of targets) {
        const hit = byId.get(orig.id);
        if (!hit) continue;
        toSave.push({
          ...orig,
          topic: hit.topic || orig.topic,
          pos: orig.pos?.trim() || hit.pos || orig.pos,
          updatedAt: now,
        });
      }
      if (toSave.length > 0) {
        await bulkPutStudyItems(toSave);
      }
      setStatusMsg({
        type: 'ok',
        text: `🏷️ AI đã phân loại Chủ đề & Từ loại hoàn tất cho ${toSave.length} thẻ trong kho!`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lỗi gọi AI phân loại chủ đề.',
      });
    } finally {
      setTopicTagging(false);
    }
  };

  const handleAIEnrich = async () => {
    if (rowsNeedingAI.length === 0) return;
    setStatusMsg(null);
    setEnriching(true);
    setEnrichProgress({ done: 0, total: rowsNeedingAI.length });

    try {
      const enriched = await enrichVocabBatchWithAI({
        apiKey: settings.geminiApiKey,
        rows: rowsNeedingAI.map((r) => ({
          hanzi: r.hanzi,
          pinyin: r.pinyin,
          hanViet: r.hanViet,
          pos: r.pos,
          topic: r.topic,
          meaning: r.meaning,
          collocation: r.collocation,
          exampleCN: r.exampleCN,
          exampleVI: r.exampleVI,
        })),
        onProgress: (done, total) => setEnrichProgress({ done, total }),
      });

      const byHanzi = new Map(enriched.map((e) => [e.hanzi, e]));
      setPreviewRows((prev) =>
        prev.map((row) => {
          const hit = byHanzi.get(row.hanzi);
          if (!hit) return row;
          return {
            ...row,
            pinyin: hit.pinyin || row.pinyin,
            hanViet: hit.hanViet || row.hanViet,
            pos: hit.pos || row.pos,
            topic: hit.topic || row.topic,
            meaning: hit.meaning || row.meaning,
            collocation: hit.collocation || row.collocation,
            exampleCN: hit.exampleCN || row.exampleCN,
            exampleVI: hit.exampleVI || row.exampleVI,
            needsEnrichment: false,
          };
        }),
      );

      setStatusMsg({
        type: 'ok',
        text: `AI Gemini đã tự động bổ sung đầy đủ Pinyin, Từ loại, Chủ đề & Ví dụ cho ${enriched.length} mục!`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lỗi gọi Gemini AI bổ sung dữ liệu.',
      });
    } finally {
      setEnriching(false);
    }
  };

  const handleCommitImport = async () => {
    const toImport = skipDuplicates
      ? previewRows.filter((r) => !r.isDuplicate)
      : previewRows;

    if (toImport.length === 0) {
      setStatusMsg({ type: 'err', text: 'Không có dòng mới nào để nhập.' });
      return;
    }

    setImporting(true);
    let added = 0;
    let skipped = 0;

    for (const row of toImport) {
      const res = await addCustomStudyItem({
        hanzi: row.hanzi,
        pinyin: row.pinyin,
        hanViet: row.hanViet || undefined,
        pos: row.pos || undefined,
        topic: row.topic || undefined,
        meaning: row.meaning || 'Chưa cập nhật nghĩa',
        collocation: row.collocation || undefined,
        exampleCN: row.exampleCN,
        exampleVI: row.exampleVI,
        category: row.category,
        type: row.type,
        subTag: row.subTag,
        literalMeaning: row.literalMeaning || undefined,
        grammarRole: row.grammarRole || undefined,
        source: 'import',
      });
      if (res.created) added++;
      else skipped++;
    }

    setImporting(false);
    setPreviewRows([]);
    setPasteText('');
    setStatusMsg({
      type: 'ok',
      text: `Nhập dữ liệu thành công! Đã thêm ${added} thẻ mới vào kho FSRS${skipped > 0 ? ` (bỏ qua ${skipped} thẻ trùng)` : ''}.`,
    });
  };

  const triggerDownloadText = (content: string, filename: string, mimeType: string) => {
    try {
      const prefix = mimeType.includes('csv') ? '\uFEFF' : '';
      const blob = new Blob([prefix + content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Sandbox may block file download; modal copy fallback remains available
    }
  };

  const handleExportJSON = async () => {
    const payload = await exportFullBackupJSON();
    const jsonText = JSON.stringify(payload, null, 2);
    const filename = `hanziflow_backup_${new Date().toISOString().slice(0, 10)}.json`;
    triggerDownloadText(jsonText, filename, 'application/json;charset=utf-8');
    setCopiedModal(false);
    setExportModal({
      title: 'Mã Sao Lưu Toàn Diện (.JSON)',
      filename,
      content: jsonText,
      mimeType: 'application/json;charset=utf-8',
    });
    setStatusMsg({
      type: 'ok',
      text: `Đã tạo bản sao lưu JSON (${payload.studyItems.length} thẻ, ${payload.reviewLogs.length} nhật ký, ${payload.essayRecords.length} bài viết). Bạn có thể tải file hoặc Copy toàn bộ mã ngay trong hộp thoại.`,
    });
  };

  const handleDownloadCSVTemplateWithModal = () => {
    const csv = downloadCSVTemplate();
    setCopiedModal(false);
    setExportModal({
      title: 'Nội dung file mẫu CSV (mau_tu_vung_hanziflow.csv)',
      filename: 'mau_tu_vung_hanziflow.csv',
      content: csv,
      mimeType: 'text/csv;charset=utf-8;',
    });
  };

  const handleExportCSVWithModal = () => {
    const csv = exportItemsToCSV(items);
    const filename = `hanziflow_export_${new Date().toISOString().slice(0, 10)}.csv`;
    setCopiedModal(false);
    setExportModal({
      title: `Xuất toàn bộ ${items.length} thẻ ra CSV`,
      filename,
      content: csv,
      mimeType: 'text/csv;charset=utf-8;',
    });
  };

  const handleCopyExportText = async () => {
    if (!exportModal) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(exportModal.content);
        setCopiedModal(true);
        return;
      }
    } catch {
      // fallback below
    }
    if (exportTextareaRef.current) {
      exportTextareaRef.current.focus();
      exportTextareaRef.current.select();
      document.execCommand('copy');
      setCopiedModal(true);
    }
  };

  const handleImportJSON = async (file: File) => {
    setStatusMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      const res = await importFullBackupJSON(parsed, restoreMode);
      setStatusMsg({
        type: 'ok',
        text: `Khôi phục JSON (${restoreMode === 'merge' ? 'Gộp' : 'Thay thế'}) thành công: ${res.items} thẻ, ${res.logs} nhật ký, ${res.essays} bài viết AI.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: `Lỗi khôi phục JSON: ${err instanceof Error ? err.message : 'File không hợp lệ.'}`,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
          Quản Lý Dữ Liệu, Nhập Excel & Sao Lưu
        </h1>
        <p className="text-xs text-stone-500">
          Nhập hàng loạt từ Excel/Google Sheets, bổ sung Pinyin/Hán-Việt/Ví dụ tự động bằng AI, và
          sao lưu toàn bộ tiến độ FSRS-5.
        </p>
      </div>

      {/* Status Notification */}
      {statusMsg && (
        <div
          className={`flex items-center gap-2 rounded-2xl border p-4 text-xs font-semibold ${
            statusMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300'
          }`}
        >
          {statusMsg.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Section 1: Templates */}
      <section className="paper-card rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
          <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
            1. Tải file mẫu chuẩn & Xuất kho từ vựng
          </h2>
        </div>
        <p className="mb-4 text-xs text-stone-500">
          Cấu trúc cột chuẩn:{' '}
          <code className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] dark:bg-stone-800">
            Hanzi, Pinyin, HanViet, POS, Meaning, Topic, Collocation, Example_CN, Example_VI,
            Category, Type, SubTag, LiteralMeaning, GrammarRole
          </code>
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleDownloadCSVTemplateWithModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-bold text-stone-800 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
          >
            <Download className="h-4 w-4 text-[#C83E37]" />
            Tải mẫu mau_tu_vung_hanziflow.csv
          </button>
          <button
            type="button"
            onClick={downloadExcelTemplate}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-bold text-stone-800 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Tải mẫu mau_tu_vung_hanziflow.xlsx
          </button>
          <button
            type="button"
            onClick={handleExportCSVWithModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 transition hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
          >
            <FileSpreadsheet className="h-4 w-4 text-sky-600" />
            Xuất toàn bộ {items.length} thẻ ra CSV
          </button>
        </div>

        {/* AI Topic Tagging Bar for Existing Warehouse */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
          <div className="text-xs">
            <p className="font-bold text-amber-950 dark:text-amber-200">
              🏷️ AI Tự động phân loại theo Chủ đề & Từ loại (gemini-3.5-flash-lite)
            </p>
            <p className="mt-0.5 text-amber-900/80 dark:text-amber-300/80">
              Hiện có <strong>{untaggedItems.length}</strong> thẻ chưa đủ Chủ đề/Từ loại trên tổng{' '}
              <strong>{items.length}</strong> thẻ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {untaggedItems.length > 0 && (
              <button
                type="button"
                disabled={topicTagging}
                onClick={() => void handleBulkAITopicTagging(false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-amber-700 disabled:opacity-50"
              >
                {topicTagging ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {topicTagging
                  ? `Đang phân loại (${topicProgress.done}/${topicProgress.total})...`
                  : `🏷️ AI Phân loại Chủ đề (${untaggedItems.length} thẻ trống)`}
              </button>
            )}
            <button
              type="button"
              disabled={topicTagging}
              onClick={() => void handleBulkAITopicTagging(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/80 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-50 disabled:opacity-50 dark:border-amber-800 dark:bg-stone-900 dark:text-amber-300"
            >
              {topicTagging ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Phân loại lại toàn bộ kho
            </button>
          </div>
          {topicTagging && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-200/70 dark:bg-amber-950">
              <div
                className="h-full rounded-full bg-amber-600 transition-all"
                style={{
                  width: `${
                    topicProgress.total > 0
                      ? Math.round((topicProgress.done / topicProgress.total) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Drag & Drop + Paste Import */}
      <section className="paper-card rounded-3xl p-5 sm:p-6">
        <h2 className="mb-4 text-base font-bold text-stone-900 dark:text-stone-100">
          2. Nhập hàng loạt từ File (.csv / .xlsx) hoặc Dán trực tiếp từ Google Sheets / Excel
        </h2>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files[0];
              if (file) void handleFile(file);
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
              isDragging
                ? 'border-[#C83E37] bg-rose-50/50 dark:bg-rose-950/20'
                : 'border-stone-300 bg-stone-50/60 dark:border-stone-700 dark:bg-stone-900/40'
            }`}
          >
            <Upload className="mb-2 h-8 w-8 text-stone-400" />
            <p className="text-sm font-bold text-stone-800 dark:text-stone-200">
              Kéo thả file CSV hoặc Excel (.xlsx) vào đây
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Hỗ trợ tự phát hiện trùng lặp theo chữ Hán
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 cursor-pointer rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900"
            >
              Chọn file từ máy
            </button>
          </div>

          {/* Paste from Sheets */}
          <div className="flex flex-col gap-2.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-300">
              <ClipboardPaste className="h-4 w-4 text-[#C83E37]" />
              Hoặc dán trực tiếp từ Excel / Google Sheets (chỉ cần cột Chữ Hán là đủ!):
            </label>
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={'Ví dụ:\n效率\tHiệu suất\n坚持\tKiên trì\n循序渐进'}
              className="font-hanzi w-full rounded-2xl border border-stone-300 bg-white p-3 text-sm focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-900"
            />
            <button
              type="button"
              disabled={!pasteText.trim()}
              onClick={handleParsePaste}
              className="cursor-pointer self-end rounded-xl bg-[#C83E37] px-4 py-2 text-xs font-bold text-white hover:bg-[#A82C25] disabled:opacity-45"
            >
              Xem trước dữ liệu dán
            </button>
          </div>
        </div>

        {/* Live Preview Table + AI Auto-Fill */}
        {previewRows.length > 0 && (
          <div className="mt-6 space-y-4 border-t border-stone-200 pt-5 dark:border-stone-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-bold text-stone-900 dark:text-stone-100">
                  Xem trước: {previewRows.length} dòng
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-stone-600 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded accent-[#C83E37]"
                  />
                  Bỏ qua thẻ trùng ({previewRows.filter((r) => r.isDuplicate).length})
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {rowsNeedingAI.length > 0 && (
                  <button
                    type="button"
                    disabled={enriching}
                    onClick={() => {
                      if (!settings.geminiApiKey.trim()) {
                        onGoToSettings();
                        return;
                      }
                      void handleAIEnrich();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-amber-700 disabled:opacity-50"
                  >
                    {enriching ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {enriching
                      ? `AI đang điền (${enrichProgress.done}/${enrichProgress.total})...`
                      : `AI Tự động bổ sung (${rowsNeedingAI.length} dòng trống)`}
                  </button>
                )}

                <button
                  type="button"
                  disabled={importing || enriching}
                  onClick={() => void handleCommitImport()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {importing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Xác nhận nhập vào kho FSRS
                </button>
              </div>
            </div>

            {enriching && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all"
                  style={{
                    width: `${
                      enrichProgress.total > 0
                        ? Math.round((enrichProgress.done / enrichProgress.total) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            )}

            <div className="max-h-80 overflow-auto rounded-2xl border border-stone-200 dark:border-stone-800">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                  <tr>
                    <th className="px-3 py-2">Trạng thái</th>
                    <th className="px-3 py-2">Hanzi</th>
                    <th className="px-3 py-2">Pinyin</th>
                    <th className="px-3 py-2">Từ loại</th>
                    <th className="px-3 py-2">Hán-Việt</th>
                    <th className="px-3 py-2">Nghĩa</th>
                    <th className="px-3 py-2">Chủ đề</th>
                    <th className="px-3 py-2">Ví dụ CN</th>
                    <th className="px-3 py-2">Cấp độ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {previewRows.map((row) => (
                    <tr
                      key={row.rowIndex}
                      className={row.isDuplicate ? 'bg-rose-50/40 opacity-60 dark:bg-rose-950/20' : ''}
                    >
                      <td className="px-3 py-2 whitespace-nowrap">
                        {row.isDuplicate ? (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                            Trùng lặp
                          </span>
                        ) : row.needsEnrichment ? (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            Thiếu cột
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            Sẵn sàng
                          </span>
                        )}
                      </td>
                      <td className="font-hanzi px-3 py-2 text-sm font-bold">{row.hanzi}</td>
                      <td className="px-3 py-2 text-stone-500">{row.pinyin}</td>
                      <td className="px-3 py-2 font-semibold text-sky-700 dark:text-sky-400">
                        {row.pos || '—'}
                      </td>
                      <td className="px-3 py-2">{row.hanViet || '—'}</td>
                      <td className="max-w-[160px] truncate px-3 py-2">{row.meaning || '—'}</td>
                      <td className="max-w-[150px] truncate px-3 py-2 text-teal-700 dark:text-teal-400">
                        {row.topic || '—'}
                      </td>
                      <td className="font-hanzi max-w-[180px] truncate px-3 py-2">
                        {row.exampleCN || '—'}
                      </td>
                      <td className="px-3 py-2 font-semibold">{row.category}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Section 3: Full JSON Backup / Restore */}
      <section className="paper-card rounded-3xl p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <DatabaseBackup className="h-5 w-5 text-sky-600" />
          <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
            3. Sao lưu & Khôi phục toàn bộ dữ liệu (.JSON)
          </h2>
        </div>
        <p className="mb-4 text-xs text-stone-500">
          Bảo toàn 100% trạng thái thuật toán FSRS-5 (Stability, Difficulty, lịch ôn), toàn bộ lịch
          sử Heatmap 90 ngày và các bài viết luận AI của bạn.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleExportJSON()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900"
          >
            <Download className="h-4 w-4" />
            Tải bản sao lưu .JSON
          </button>

          <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-800/60">
            <span className="font-semibold text-stone-500">Chế độ khôi phục:</span>
            <select
              value={restoreMode}
              onChange={(e) => setRestoreMode(e.target.value as 'merge' | 'replace')}
              className="bg-transparent font-bold text-stone-800 focus:outline-none dark:text-stone-100"
            >
              <option value="merge">Gộp vào dữ liệu hiện tại</option>
              <option value="replace">Thay thế toàn bộ</option>
            </select>
          </div>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportJSON(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
          >
            <Upload className="h-4 w-4 text-sky-600" />
            Khôi phục từ file .JSON
          </button>
        </div>
      </section>

      {/* Export Copy-Text Fallback Modal (works even when sandbox blocks file downloads) */}
      {exportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
          onClick={() => setExportModal(null)}
          role="dialog"
          aria-modal="true"
          aria-label={exportModal.title}
        >
          <div
            className="paper-card animate-card-in flex max-h-[88vh] w-full max-w-2xl flex-col rounded-3xl p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-stone-200 pb-3 dark:border-stone-800">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {exportModal.title}
                </h3>
                <p className="text-xs text-stone-500">
                  Nếu trình duyệt hoặc khung Preview chặn tự động tải file, hãy bấm{' '}
                  <strong>Copy toàn bộ mã</strong> và dán lưu ra file <code>{exportModal.filename}</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModal(null)}
                className="cursor-pointer rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              ref={exportTextareaRef}
              readOnly
              rows={12}
              value={exportModal.content}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full flex-1 rounded-2xl border border-stone-200 bg-stone-50 p-3 font-mono text-[11px] leading-relaxed text-stone-800 focus:border-[#C83E37] focus:outline-none dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  triggerDownloadText(
                    exportModal.content,
                    exportModal.filename,
                    exportModal.mimeType,
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                <Download className="h-4 w-4" />
                Tải file ({exportModal.filename})
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyExportText()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#C83E37] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#A82C25]"
                >
                  {copiedModal ? (
                    <>
                      <Check className="h-4 w-4" />
                      Đã Copy toàn bộ mã!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy toàn bộ mã
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
