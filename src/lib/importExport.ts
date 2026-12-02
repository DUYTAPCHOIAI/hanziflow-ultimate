import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { Category, ItemType, StudyItem } from '../types/schema';
import { getAutoPinyin } from './chineseUtils';

export const TEMPLATE_COLUMNS = [
  'Hanzi',
  'Pinyin',
  'HanViet',
  'POS',
  'Meaning',
  'Topic',
  'Collocation',
  'Example_CN',
  'Example_VI',
  'Category',
  'Type',
  'SubTag',
  'LiteralMeaning',
  'GrammarRole',
] as const;

export interface ImportRowPreview {
  rowIndex: number;
  hanzi: string;
  pinyin: string;
  hanViet: string;
  pos: string;
  meaning: string;
  topic: string;
  collocation: string;
  exampleCN: string;
  exampleVI: string;
  category: Category;
  type: ItemType;
  subTag: string;
  literalMeaning: string;
  grammarRole: string;
  isDuplicate: boolean;
  needsEnrichment: boolean;
}

const VALID_CATEGORIES: Set<string> = new Set([
  'HSK1',
  'HSK2',
  'HSK3',
  'HSK4',
  'HSK5',
  'BUSINESS',
  'SPOKEN',
  'IDIOM',
  'CONFUSABLE',
]);

const VALID_TYPES: Set<string> = new Set([
  'vocab',
  'grammar',
  'spoken',
  'idiom',
  'confusable',
]);

const TEMPLATE_SAMPLE_ROWS: Array<Record<(typeof TEMPLATE_COLUMNS)[number], string>> = [
  {
    Hanzi: '沟通',
    Pinyin: 'gōutōng',
    HanViet: 'Câu thông',
    POS: 'Động từ',
    Meaning: 'Giao tiếp, trao đổi thông tin',
    Topic: 'Công việc & Kinh doanh',
    Collocation: '有效沟通 / 沟通能力 / 及时沟通',
    Example_CN: '团队成员之间保持及时沟通可以减少很多误会。',
    Example_VI: 'Duy trì trao đổi kịp thời giữa các thành viên nhóm có thể giảm thiểu rất nhiều hiểu lầm.',
    Category: 'BUSINESS',
    Type: 'vocab',
    SubTag: 'Phối hợp nhóm',
    LiteralMeaning: '',
    GrammarRole: '',
  },
  {
    Hanzi: '循序渐进',
    Pinyin: 'xúnxù jiànjìn',
    HanViet: 'Tuần tự tiệm tiến',
    POS: 'Thành ngữ',
    Meaning: 'Tiến từng bước theo trình tự hợp lý, không nóng vội',
    Topic: 'Nghị lực & Phát triển',
    Collocation: '循序渐进地学习 / 循序渐进的过程',
    Example_CN: '语言学习应当循序渐进，切忌急于求成。',
    Example_VI: 'Học ngôn ngữ nên tiến từng bước theo trình tự, tránh nóng vội muốn thành công ngay.',
    Category: 'IDIOM',
    Type: 'idiom',
    SubTag: 'Nỗ lực & Thành công',
    LiteralMeaning: 'Theo đúng thứ tự (循序) mà tiến dần từng bước (渐进).',
    GrammarRole: 'Làm vị ngữ hoặc trạng ngữ (循序渐进地+V).',
  },
];

function cleanTemplateSamples(): Array<Record<string, string>> {
  return TEMPLATE_SAMPLE_ROWS.map((row) => {
    const out: Record<string, string> = {};
    for (const col of TEMPLATE_COLUMNS) {
      out[col] = row[col] ?? '';
    }
    return out;
  });
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function generateCSVTemplateString(): string {
  return Papa.unparse({
    fields: [...TEMPLATE_COLUMNS],
    data: cleanTemplateSamples().map((r) => TEMPLATE_COLUMNS.map((c) => r[c] ?? '')),
  });
}

export function downloadCSVTemplate(): string {
  const csv = generateCSVTemplateString();
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, 'mau_tu_vung_hanziflow.csv');
  return csv;
}

export function downloadExcelTemplate(): void {
  const worksheet = XLSX.utils.json_to_sheet(cleanTemplateSamples(), {
    header: [...TEMPLATE_COLUMNS],
  });
  worksheet['!cols'] = [
    { wch: 16 },
    { wch: 20 },
    { wch: 18 },
    { wch: 16 },
    { wch: 28 },
    { wch: 22 },
    { wch: 28 },
    { wch: 36 },
    { wch: 36 },
    { wch: 12 },
    { wch: 12 },
    { wch: 18 },
    { wch: 24 },
    { wch: 24 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'HanziFlow_Template');
  const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerFileDownload(blob, 'mau_tu_vung_hanziflow.xlsx');
}

export function generateItemsCSVString(items: StudyItem[]): string {
  const data = items.map((item) => [
    item.hanzi,
    item.pinyin,
    item.hanViet ?? '',
    item.pos ?? '',
    item.meaning,
    item.topic ?? '',
    item.collocation ?? '',
    item.exampleCN,
    item.exampleVI,
    item.category,
    item.type,
    item.subTag,
    item.literalMeaning ?? '',
    item.grammarRole ?? '',
  ]);
  return Papa.unparse({ fields: [...TEMPLATE_COLUMNS], data });
}

export function exportItemsToCSV(items: StudyItem[]): string {
  const csv = generateItemsCSVString(items);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `hanziflow_export_${new Date().toISOString().slice(0, 10)}.csv`);
  return csv;
}

function pickField(record: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    for (const rk of Object.keys(record)) {
      if (rk.trim().toLowerCase() === k.toLowerCase()) {
        const val = record[rk];
        if (val !== undefined && val !== null) {
          return String(val).trim();
        }
      }
    }
  }
  return '';
}

function normalizeCategory(raw: string): Category {
  const upper = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (VALID_CATEGORIES.has(upper)) return upper as Category;
  if (upper.includes('1')) return 'HSK1';
  if (upper.includes('2')) return 'HSK2';
  if (upper.includes('3')) return 'HSK3';
  if (upper.includes('4')) return 'HSK4';
  if (upper.includes('5')) return 'HSK5';
  if (upper.includes('BIZ') || upper.includes('CÔNG')) return 'BUSINESS';
  if (upper.includes('SPOK') || upper.includes('GIAO')) return 'SPOKEN';
  if (upper.includes('IDIOM') || upper.includes('THÀNH') || upper.includes('成语')) return 'IDIOM';
  if (upper.includes('CONF') || upper.includes('NHẦM')) return 'CONFUSABLE';
  return 'HSK4';
}

function normalizeType(raw: string, category: Category): ItemType {
  const lower = raw.trim().toLowerCase();
  if (VALID_TYPES.has(lower)) return lower as ItemType;
  if (category === 'IDIOM') return 'idiom';
  if (category === 'SPOKEN') return 'spoken';
  if (category === 'CONFUSABLE') return 'confusable';
  return 'vocab';
}

export function buildPreviewRows(
  rawRecords: Array<Record<string, unknown>>,
  existingHanziSet: Set<string>,
): ImportRowPreview[] {
  const seenInBatch = new Set<string>();
  const rows: ImportRowPreview[] = [];

  rawRecords.forEach((rec, idx) => {
    const hanzi = pickField(rec, ['Hanzi', 'Chữ Hán', 'Chinese', 'Word', 'Từ']);
    if (!hanzi) return;

    const rawPinyin = pickField(rec, ['Pinyin', 'Phiên âm']);
    const hanViet = pickField(rec, ['HanViet', 'Han_Viet', 'Hán Việt', 'AmHanViet']);
    const pos = pickField(rec, ['POS', 'Từ loại', 'TuLoai', 'PartOfSpeech', 'WordType']);
    const meaning = pickField(rec, ['Meaning', 'Nghĩa', 'Meaning_VI', 'Vietnamese']);
    const topic = pickField(rec, ['Topic', 'Chủ đề', 'ChuDe', 'Theme']);
    const collocation = pickField(rec, ['Collocation', 'Cụm từ']);
    const exampleCN = pickField(rec, ['Example_CN', 'ExampleCN', 'Ví dụ CN']);
    const exampleVI = pickField(rec, ['Example_VI', 'ExampleVI', 'Ví dụ VI']);
    const category = normalizeCategory(pickField(rec, ['Category', 'Danh mục', 'HSK']));
    const type = normalizeType(pickField(rec, ['Type', 'Loại']), category);
    const subTag = pickField(rec, ['SubTag', 'Sub_Tag', 'Nhãn phụ']) || 'Tự nhập';
    const literalMeaning = pickField(rec, ['LiteralMeaning', 'Literal_Meaning', 'Nghĩa đen']);
    const grammarRole = pickField(rec, ['GrammarRole', 'Grammar_Role', 'Vai trò ngữ pháp']);

    const isDuplicate = existingHanziSet.has(hanzi) || seenInBatch.has(hanzi);
    seenInBatch.add(hanzi);

    const needsEnrichment =
      !rawPinyin || !hanViet || !pos || !meaning || !topic || !collocation || !exampleCN;

    rows.push({
      rowIndex: idx + 1,
      hanzi,
      pinyin: rawPinyin || getAutoPinyin(hanzi),
      hanViet,
      pos,
      meaning,
      topic,
      collocation,
      exampleCN,
      exampleVI,
      category,
      type,
      subTag,
      literalMeaning,
      grammarRole,
      isDuplicate,
      needsEnrichment,
    });
  });

  return rows;
}

export async function parseImportFile(
  file: File,
  existingHanziSet: Set<string>,
): Promise<ImportRowPreview[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheet = workbook.SheetNames[0];
    if (!firstSheet) return [];
    const sheet = workbook.Sheets[firstSheet];
    const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    return buildPreviewRows(jsonRows, existingHanziSet);
  }

  const text = await file.text();
  return parsePastedTabularText(text, existingHanziSet);
}

/**
 * Parses text pasted directly from Excel / Google Sheets (TSV) or CSV.
 * Supports header-less quick paste (e.g. column 1 = Hanzi, column 2 = Meaning).
 */
export function parsePastedTabularText(
  text: string,
  existingHanziSet: Set<string>,
): ImportRowPreview[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
  const hasHeader = /hanzi|pinyin|meaning|category|chữ hán|từ loại|pos|topic/i.test(firstLine);

  if (hasHeader) {
    const parsed = Papa.parse<Record<string, unknown>>(trimmed, {
      header: true,
      skipEmptyLines: true,
    });
    return buildPreviewRows(parsed.data, existingHanziSet);
  }

  const parsed = Papa.parse<string[]>(trimmed, {
    header: false,
    skipEmptyLines: true,
  });

  const mapped: Array<Record<string, unknown>> = parsed.data.map((cols) => {
    const rec: Record<string, unknown> = {};
    if (cols.length === 1) {
      rec.Hanzi = cols[0];
    } else if (cols.length === 2) {
      rec.Hanzi = cols[0];
      rec.Meaning = cols[1];
    } else {
      TEMPLATE_COLUMNS.forEach((colName, idx) => {
        if (cols[idx] !== undefined) {
          rec[colName] = cols[idx];
        }
      });
    }
    return rec;
  });

  return buildPreviewRows(mapped, existingHanziSet);
}
