export type Category =
  | 'HSK1'
  | 'HSK2'
  | 'HSK3'
  | 'HSK4'
  | 'HSK5'
  | 'BUSINESS'
  | 'SPOKEN'
  | 'IDIOM'
  | 'CONFUSABLE';

export type ItemType = 'vocab' | 'grammar' | 'spoken' | 'idiom' | 'confusable';

export type NuanceTag = 'Thân mật' | 'Trung tính' | 'Trang trọng' | 'Văn viết';

export type ItemSource = 'seed' | 'import' | 'mined' | 'manual';

/**
 * FSRS-5 Card State (mirrors ts-fsrs State enum values: 0=New, 1=Learning, 2=Review, 3=Relearning)
 */
export type FSRSState = 0 | 1 | 2 | 3;

export interface FSRSCardData {
  due: number; // Unix timestamp in ms
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  state: FSRSState;
  last_review?: number; // Unix timestamp in ms
  learning_steps?: number;
}

export interface ContrastPair {
  partnerHanzi: string;
  partnerPinyin: string;
  differenceVI: string;
  contrastExampleCN: string;
  contrastExampleVI: string;
}

export interface StudyItem {
  id: string;
  hanzi: string;
  pinyin: string;
  hanViet?: string;
  meaning: string;
  category: Category;
  type: ItemType;
  /** Part of Speech in Vietnamese, e.g., Danh từ, Động từ, Tính từ, Phó từ, Thành ngữ */
  pos?: string;
  /** Real-world thematic topic for cross-level filtering, e.g., Công việc & Kinh doanh */
  topic?: string;
  subTag: string;
  radicalBreakdown?: string;
  collocation?: string;
  exampleCN: string;
  exampleVI: string;
  grammarFormula?: string;
  commonMistakeVI?: string;
  nuanceTag?: NuanceTag;
  literalMeaning?: string;
  figurativeMeaning?: string;
  grammarRole?: string;
  contrastPair?: ContrastPair;
  fsrs: FSRSCardData;
  createdAt: number;
  updatedAt?: number;
  source: ItemSource;
  /** Flagged automatically on sprint errors or high lapses */
  rescueFlag?: boolean;
}

/** Rating values matching ts-fsrs: 1=Again, 2=Hard, 3=Good, 4=Easy */
export type FSRSRating = 1 | 2 | 3 | 4;

export interface ReviewLog {
  id: string;
  itemId: string;
  dateKey: string; // YYYY-MM-DD in local timezone
  timestamp: number;
  rating: FSRSRating;
  isCorrect: boolean;
  durationMs: number;
  mode: StudyModeKey;
  category: Category;
}

export interface EssayRecord {
  id: string;
  createdAt: number;
  mode: 'sentence' | 'essay';
  promptTitle: string;
  mandatoryWords: string[];
  userText: string;
  charCount: number;
  score: number; // 1-10 or HSK band score
  hskBand?: string;
  feedbackVI: string;
  idiomCheck?: string;
  correctedCN: string;
  nativeUpgradeCN: string;
}

export type MascotType = 'cat' | 'dog' | 'off';

export interface AppSettings {
  id: 'default';
  theme: 'light' | 'dark';
  mascotType?: MascotType;
  showPinyin: boolean;
  showToneColors: boolean;
  showHanViet: boolean;
  ttsRate: 0.6 | 0.7 | 0.85 | 1.0;
  targetRetention: number; // 0.80 - 0.97
  dailyNewLimit: number;
  dailyReviewGoal: number;
  geminiApiKey: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  lastSyncedAt?: number;
}

export type StudyModeKey =
  | 'interleaved'
  | 'vocab'
  | 'grammar'
  | 'sentence'
  | 'cloze'
  | 'translate'
  | 'ai_workshop'
  | 'sprint';

export type AppTab =
  | 'dashboard'
  | 'study'
  | 'decks'
  | 'weakness'
  | 'data'
  | 'settings';

export const CATEGORY_META: Record<
  Category,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  HSK1: {
    label: 'HSK 1 (Sơ cấp)',
    shortLabel: 'HSK 1',
    color: '#0D9488',
    description: 'Nền tảng cốt lõi chuẩn HSK 3.0',
  },
  HSK2: {
    label: 'HSK 2 (Cơ bản)',
    shortLabel: 'HSK 2',
    color: '#0284C7',
    description: 'Mở rộng giao tiếp và ngữ pháp thường ngày',
  },
  HSK3: {
    label: 'HSK 3 (Tiền trung cấp)',
    shortLabel: 'HSK 3',
    color: '#2563EB',
    description: 'Câu phức, bổ ngữ và biểu đạt ý kiến',
  },
  HSK4: {
    label: 'HSK 4 (Trung cấp)',
    shortLabel: 'HSK 4',
    color: '#D97706',
    description: 'Từ vựng học thuật, báo chí và luận điểm',
  },
  HSK5: {
    label: 'HSK 5 (Trung cao cấp)',
    shortLabel: 'HSK 5',
    color: '#C83E37',
    description: 'Văn viết trang trọng và biểu đạt sắc thái tinh tế',
  },
  BUSINESS: {
    label: 'Tiếng Trung Công Sở',
    shortLabel: 'Công sở',
    color: '#0F766E',
    description: 'Họp hành, KPI, đàm phán giá, email & đối ngoại',
  },
  SPOKEN: {
    label: 'Giao Tiếp Thực Tế',
    shortLabel: 'Giao tiếp',
    color: '#EA580C',
    description: 'Phản xạ tự nhiên theo bối cảnh đời sống bản xứ',
  },
  IDIOM: {
    label: 'Thành Ngữ Nâng Band (成语)',
    shortLabel: 'Thành ngữ',
    color: '#B91C1C',
    description: '成语 ăn điểm cao trong bài viết HSK 4–5',
  },
  CONFUSABLE: {
    label: 'Cặp Từ Dễ Nhầm',
    shortLabel: 'Từ dễ nhầm',
    color: '#7C2D12',
    description: 'Phân biệt sắc thái tinh vi hay sai ở HSK 3–5',
  },
};

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  vocab: 'Từ vựng',
  grammar: 'Ngữ pháp',
  spoken: 'Giao tiếp',
  idiom: 'Thành ngữ',
  confusable: 'Từ dễ nhầm',
};

export const POS_OPTIONS = [
  'Danh từ',
  'Động từ',
  'Tính từ',
  'Phó từ',
  'Liên từ',
  'Giới từ',
  'Lượng từ',
  'Trợ từ',
  'Thành ngữ',
  'Cấu trúc',
  'Khẩu ngữ',
  'Cụm từ',
] as const;

export const STANDARD_TOPICS = [
  'Học tập & Thi cử',
  'Công việc & Kinh doanh',
  'Giao tiếp & Xã hội',
  'Đời sống & Gia đình',
  'Du lịch & Di chuyển',
  'Tâm lý & Cảm xúc',
  'Kinh tế & Công nghệ',
  'Nghị lực & Phát triển',
  'Thời gian & Quản lý',
] as const;

