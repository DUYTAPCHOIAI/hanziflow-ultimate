import Dexie, { type Table } from 'dexie';
import { buildSeedStudyItems, SEED_POS_TOPIC_MAP } from '../data';
import type {
  AppSettings,
  Category,
  EssayRecord,
  FSRSRating,
  ItemType,
  ReviewLog,
  StudyItem,
  StudyModeKey,
} from '../types/schema';
import { createInitialFSRS, scheduleFSRS, toLocalDateKey } from './fsrsEngine';
import type { BackupPayload } from './syncAdapter';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  theme: 'light',
  mascotType: 'cat',
  showPinyin: false, // Hidden by default for active recall
  showToneColors: true,
  showHanViet: true,
  ttsRate: 0.85,
  targetRetention: 0.9,
  dailyNewLimit: 20,
  dailyReviewGoal: 40,
  geminiApiKey: '',
  supabaseUrl: '',
  supabaseAnonKey: '',
};

const FALLBACK_STORAGE_KEY = 'hanziflow_ultimate_fallback_v1';

export interface StoreSnapshot {
  studyItems: StudyItem[];
  reviewLogs: ReviewLog[];
  essayRecords: EssayRecord[];
  settings: AppSettings;
  storageMode: 'indexeddb' | 'localstorage' | 'memory';
}

class HanziFlowDB extends Dexie {
  studyItems!: Table<StudyItem, string>;
  reviewLogs!: Table<ReviewLog, string>;
  essayRecords!: Table<EssayRecord, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('HanziFlowUltimateDB');
    this.version(1).stores({
      studyItems:
        'id, hanzi, category, type, subTag, source, rescueFlag, createdAt, fsrs.due, fsrs.state',
      reviewLogs: 'id, itemId, dateKey, timestamp, mode, category',
      essayRecords: 'id, createdAt, mode',
      settings: 'id',
    });
    this.version(2).stores({
      studyItems:
        'id, hanzi, category, type, pos, topic, subTag, source, rescueFlag, createdAt, fsrs.due, fsrs.state',
      reviewLogs: 'id, itemId, dateKey, timestamp, mode, category',
      essayRecords: 'id, createdAt, mode',
      settings: 'id',
    });
  }
}

export const db = new HanziFlowDB();

interface MemoryStoreData {
  studyItems: StudyItem[];
  reviewLogs: ReviewLog[];
  essayRecords: EssayRecord[];
  settings: AppSettings;
}

// Reactive fallback store (used seamlessly when IndexedDB is unavailable in sandboxed blob: iframes)
let fallbackActive = false;
let fallbackMode: 'indexeddb' | 'localstorage' | 'memory' = 'indexeddb';
let memoryState: MemoryStoreData | null = null;

const listeners = new Set<() => void>();

export function subscribeFallbackStore(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function notifyFallbackListeners(): void {
  for (const cb of listeners) cb();
}

export function isUsingFallbackStorage(): boolean {
  return fallbackActive;
}

export function getStorageMode(): 'indexeddb' | 'localstorage' | 'memory' {
  return fallbackMode;
}

export function getFallbackSnapshot(): StoreSnapshot | null {
  if (!fallbackActive || !memoryState) return null;
  return {
    studyItems: memoryState.studyItems,
    reviewLogs: memoryState.reviewLogs,
    essayRecords: memoryState.essayRecords,
    settings: memoryState.settings,
    storageMode: fallbackMode,
  };
}

function persistFallbackToLocalStorage(): void {
  if (!memoryState || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(memoryState));
    fallbackMode = 'localstorage';
  } catch {
    fallbackMode = 'memory';
  }
}

function loadFallbackStore(): void {
  if (memoryState) return;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MemoryStoreData>;
        if (Array.isArray(parsed.studyItems) && parsed.studyItems.length > 0) {
          memoryState = {
            studyItems: parsed.studyItems,
            reviewLogs: Array.isArray(parsed.reviewLogs) ? parsed.reviewLogs : [],
            essayRecords: Array.isArray(parsed.essayRecords) ? parsed.essayRecords : [],
            settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}), id: 'default' },
          };
          fallbackMode = 'localstorage';
          return;
        }
      }
    } catch {
      // localStorage unavailable (e.g. strict opaque origin)
    }
  }

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;

  memoryState = {
    studyItems: buildSeedStudyItems(Date.now()),
    reviewLogs: [],
    essayRecords: [],
    settings: { ...DEFAULT_SETTINGS, theme: prefersDark ? 'dark' : 'light' },
  };
  persistFallbackToLocalStorage();
}

let seedPromise: Promise<void> | null = null;

/**
 * Ensures IndexedDB has default settings and all 106 pre-seeded items on first launch.
 * NEVER overwrites existing items on F5 / reload.
 * Falls back cleanly to localStorage / memory if IndexedDB is blocked (e.g. blob: iframe).
 */
export function ensureDatabaseReady(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        await db.open();
        const existingSettings = await db.settings.get('default');
        if (!existingSettings) {
          const prefersDark =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-color-scheme: dark)').matches;
          await db.settings.put({
            ...DEFAULT_SETTINGS,
            theme: prefersDark ? 'dark' : 'light',
          });
        }

        const itemCount = await db.studyItems.count();
        if (itemCount === 0) {
          // First-time seed ONLY; never overwrite user's existing FSRS progress on reload
          const seedItems = buildSeedStudyItems(Date.now());
          await db.studyItems.bulkAdd(seedItems).catch(async () => {
            // If partial race occurred, insert only missing IDs without touching existing ones
            const existingKeys = new Set(await db.studyItems.toCollection().primaryKeys());
            const missing = seedItems.filter((s) => !existingKeys.has(s.id));
            if (missing.length > 0) {
              await db.studyItems.bulkAdd(missing);
            }
          });
        } else {
          // Non-destructive backfill: only populate missing pos/topic on seed items, never touch FSRS
          const allExisting = await db.studyItems.toArray();
          const toPatch: StudyItem[] = [];
          for (const item of allExisting) {
            const meta = SEED_POS_TOPIC_MAP[item.id];
            if (meta && (!item.pos || !item.topic)) {
              toPatch.push({
                ...item,
                pos: item.pos || meta.pos,
                topic: item.topic || meta.topic,
              });
            }
          }
          if (toPatch.length > 0) {
            await db.studyItems.bulkPut(toPatch);
          }
        }
        fallbackActive = false;
        fallbackMode = 'indexeddb';
      } catch (err) {
        console.warn('IndexedDB unavailable, activating fallback persistence:', err);
        fallbackActive = true;
        loadFallbackStore();
        notifyFallbackListeners();
      }
    })();
  }
  return seedPromise;
}

export async function updateSettings(
  patch: Partial<Omit<AppSettings, 'id'>>,
): Promise<AppSettings> {
  if (fallbackActive) {
    loadFallbackStore();
    const next: AppSettings = { ...memoryState!.settings, ...patch, id: 'default' };
    memoryState = { ...memoryState!, settings: next };
    persistFallbackToLocalStorage();
    notifyFallbackListeners();
    return next;
  }

  const current = (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
  const next: AppSettings = { ...current, ...patch, id: 'default' };
  await db.settings.put(next);
  return next;
}

export async function recordItemReview(params: {
  item: StudyItem;
  rating: FSRSRating;
  durationMs: number;
  mode: StudyModeKey;
  targetRetention: number;
  forceRescue?: boolean;
}): Promise<StudyItem> {
  const now = new Date();
  const nextFsrs = scheduleFSRS(params.item.fsrs, params.rating, params.targetRetention, now);
  const isCorrect = params.rating >= 2;

  // Guarantee lapses increments visibly when user clicks "1. Quên" even on a brand-new card
  if (params.rating === 1 && nextFsrs.lapses <= params.item.fsrs.lapses) {
    nextFsrs.lapses = params.item.fsrs.lapses + 1;
  }

  // Auto-flag for Weakness Tracker on "1. Quên" or forced sprint error; clear once solidly reviewed
  let nextRescueFlag = params.item.rescueFlag ?? false;
  if (params.forceRescue || params.rating === 1) {
    nextRescueFlag = true;
  } else if (params.rating >= 3 && nextFsrs.reps >= 2 && nextFsrs.state === 2) {
    nextRescueFlag = false;
  }

  const updatedItem: StudyItem = {
    ...params.item,
    fsrs: nextFsrs,
    rescueFlag: nextRescueFlag,
    updatedAt: now.getTime(),
  };

  const log: ReviewLog = {
    id: `log-${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    itemId: params.item.id,
    dateKey: toLocalDateKey(now),
    timestamp: now.getTime(),
    rating: params.rating,
    isCorrect,
    durationMs: Math.min(300_000, Math.max(500, Math.round(params.durationMs))),
    mode: params.mode,
    category: params.item.category,
  };

  if (fallbackActive) {
    loadFallbackStore();
    memoryState = {
      ...memoryState!,
      studyItems: memoryState!.studyItems.map((it) =>
        it.id === updatedItem.id ? updatedItem : it,
      ),
      reviewLogs: [...memoryState!.reviewLogs, log],
    };
    persistFallbackToLocalStorage();
    notifyFallbackListeners();
    return updatedItem;
  }

  // Persist immediately to IndexedDB atomically
  await db.transaction('rw', db.studyItems, db.reviewLogs, async () => {
    await db.studyItems.put(updatedItem);
    await db.reviewLogs.add(log);
  });

  return updatedItem;
}

export async function flagItemForRescue(itemId: string, rescue: boolean = true): Promise<void> {
  if (fallbackActive) {
    loadFallbackStore();
    memoryState = {
      ...memoryState!,
      studyItems: memoryState!.studyItems.map((it) =>
        it.id === itemId ? { ...it, rescueFlag: rescue, updatedAt: Date.now() } : it,
      ),
    };
    persistFallbackToLocalStorage();
    notifyFallbackListeners();
    return;
  }

  const item = await db.studyItems.get(itemId);
  if (!item) return;
  await db.studyItems.put({
    ...item,
    rescueFlag: rescue,
    updatedAt: Date.now(),
  });
}

export async function deleteStudyItem(itemId: string): Promise<void> {
  if (fallbackActive) {
    loadFallbackStore();
    memoryState = {
      ...memoryState!,
      studyItems: memoryState!.studyItems.filter((it) => it.id !== itemId),
    };
    persistFallbackToLocalStorage();
    notifyFallbackListeners();
    return;
  }
  await db.studyItems.delete(itemId);
}

export async function deleteEssayRecord(essayId: string): Promise<void> {
  if (fallbackActive) {
    loadFallbackStore();
    memoryState = {
      ...memoryState!,
      essayRecords: memoryState!.essayRecords.filter((e) => e.id !== essayId),
    };
    persistFallbackToLocalStorage();
    notifyFallbackListeners();
    return;
  }
  await db.essayRecords.delete(essayId);
}

export async function bulkPutStudyItems(items: StudyItem[]): Promise<void> {
  if (fallbackActive) {
    loadFallbackStore();
    const map = new Map(memoryState!.studyItems.map((it) => [it.id, it]));
    for (const it of items) map.set(it.id, it);
    memoryState = { ...memoryState!, studyItems: Array.from(map.values()) };
    persistFallbackToLocalStorage();
    notifyFallbackListeners();
    return;
  }
  await db.studyItems.bulkPut(items);
}

export async function updateStudyItem(updated: StudyItem): Promise<void> {
  const next: StudyItem = { ...updated, updatedAt: Date.now() };
  if (fallbackActive) {
    loadFallbackStore();
    memoryState = {
      ...memoryState!,
      studyItems: memoryState!.studyItems.map((it) => (it.id === next.id ? next : it)),
    };
    persistFallbackToLocalStorage();
    notifyFallbackListeners();
    return;
  }
  await db.studyItems.put(next);
}

export async function addCustomStudyItem(input: {
  hanzi: string;
  pinyin: string;
  hanViet?: string;
  meaning: string;
  category: Category;
  type: ItemType;
  pos?: string;
  topic?: string;
  subTag: string;
  radicalBreakdown?: string;
  collocation?: string;
  exampleCN: string;
  exampleVI: string;
  grammarFormula?: string;
  commonMistakeVI?: string;
  literalMeaning?: string;
  figurativeMeaning?: string;
  grammarRole?: string;
  source: StudyItem['source'];
}): Promise<{ item: StudyItem; created: boolean }> {
  const cleanHanzi = input.hanzi.trim();

  if (fallbackActive) {
    loadFallbackStore();
    const existing = memoryState!.studyItems.find((i) => i.hanzi === cleanHanzi);
    if (existing) return { item: existing, created: false };

    const now = Date.now();
    const item: StudyItem = {
      id: `item-${now}-${Math.random().toString(36).slice(2, 7)}`,
      hanzi: cleanHanzi,
      pinyin: input.pinyin.trim(),
      hanViet: input.hanViet?.trim() || undefined,
      meaning: input.meaning.trim(),
      category: input.category,
      type: input.type,
      pos: input.pos?.trim() || undefined,
      topic: input.topic?.trim() || undefined,
      subTag: input.subTag.trim() || 'Tự thu thập',
      radicalBreakdown: input.radicalBreakdown?.trim() || undefined,
      collocation: input.collocation?.trim() || undefined,
      exampleCN: input.exampleCN.trim(),
      exampleVI: input.exampleVI.trim(),
      grammarFormula: input.grammarFormula?.trim() || undefined,
      commonMistakeVI: input.commonMistakeVI?.trim() || undefined,
      literalMeaning: input.literalMeaning?.trim() || undefined,
      figurativeMeaning: input.figurativeMeaning?.trim() || undefined,
      grammarRole: input.grammarRole?.trim() || undefined,
      fsrs: createInitialFSRS(new Date(now)),
      createdAt: now,
      updatedAt: now,
      source: input.source,
      rescueFlag: false,
    };
    memoryState = {
      ...memoryState!,
      studyItems: [...memoryState!.studyItems, item],
    };
    persistFallbackToLocalStorage();
    notifyFallbackListeners();
    return { item, created: true };
  }

  const existing = await db.studyItems.where('hanzi').equals(cleanHanzi).first();
  if (existing) {
    return { item: existing, created: false };
  }

  const now = Date.now();
  const item: StudyItem = {
    id: `item-${now}-${Math.random().toString(36).slice(2, 7)}`,
    hanzi: cleanHanzi,
    pinyin: input.pinyin.trim(),
    hanViet: input.hanViet?.trim() || undefined,
    meaning: input.meaning.trim(),
    category: input.category,
    type: input.type,
    pos: input.pos?.trim() || undefined,
    topic: input.topic?.trim() || undefined,
    subTag: input.subTag.trim() || 'Tự thu thập',
    radicalBreakdown: input.radicalBreakdown?.trim() || undefined,
    collocation: input.collocation?.trim() || undefined,
    exampleCN: input.exampleCN.trim(),
    exampleVI: input.exampleVI.trim(),
    grammarFormula: input.grammarFormula?.trim() || undefined,
    commonMistakeVI: input.commonMistakeVI?.trim() || undefined,
    literalMeaning: input.literalMeaning?.trim() || undefined,
    figurativeMeaning: input.figurativeMeaning?.trim() || undefined,
    grammarRole: input.grammarRole?.trim() || undefined,
    fsrs: createInitialFSRS(new Date(now)),
    createdAt: now,
    updatedAt: now,
    source: input.source,
    rescueFlag: false,
  };

  await db.studyItems.put(item);
  return { item, created: true };
}

export async function saveEssayRecord(
  record: Omit<EssayRecord, 'id' | 'createdAt'>,
): Promise<EssayRecord> {
  const full: EssayRecord = {
    ...record,
    id: `essay-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
  };

  if (fallbackActive) {
    loadFallbackStore();
    memoryState = {
      ...memoryState!,
      essayRecords: [full, ...memoryState!.essayRecords],
    };
    persistFallbackToLocalStorage();
    notifyFallbackListeners();
    return full;
  }

  await db.essayRecords.put(full);
  return full;
}

export async function exportFullBackupJSON(): Promise<BackupPayload> {
  let studyItems: StudyItem[];
  let reviewLogs: ReviewLog[];
  let essayRecords: EssayRecord[];
  let settings: AppSettings | undefined;

  if (fallbackActive) {
    loadFallbackStore();
    studyItems = memoryState!.studyItems;
    reviewLogs = memoryState!.reviewLogs;
    essayRecords = memoryState!.essayRecords;
    settings = memoryState!.settings;
  } else {
    [studyItems, reviewLogs, essayRecords, settings] = await Promise.all([
      db.studyItems.toArray(),
      db.reviewLogs.toArray(),
      db.essayRecords.toArray(),
      db.settings.get('default'),
    ]);
  }

  const safeSettings = settings
    ? {
        theme: settings.theme,
        mascotType: settings.mascotType ?? 'cat',
        showPinyin: settings.showPinyin,
        showToneColors: settings.showToneColors,
        showHanViet: settings.showHanViet,
        ttsRate: settings.ttsRate,
        targetRetention: settings.targetRetention,
        dailyNewLimit: settings.dailyNewLimit,
        dailyReviewGoal: settings.dailyReviewGoal,
      }
    : undefined;

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'HanziFlow Ultimate',
    studyItems,
    reviewLogs,
    essayRecords,
    settings: safeSettings,
  };
}

export async function importFullBackupJSON(
  payload: BackupPayload,
  mode: 'merge' | 'replace' = 'merge',
): Promise<{ items: number; logs: number; essays: number }> {
  if (!payload || !Array.isArray(payload.studyItems)) {
    throw new Error('File JSON không đúng định dạng sao lưu HanziFlow Ultimate.');
  }

  if (fallbackActive) {
    loadFallbackStore();
    const baseItems = mode === 'replace' ? [] : memoryState!.studyItems;
    const itemMap = new Map(baseItems.map((i) => [i.id, i]));
    for (const it of payload.studyItems) itemMap.set(it.id, it);

    const baseLogs = mode === 'replace' ? [] : memoryState!.reviewLogs;
    const logMap = new Map(baseLogs.map((l) => [l.id, l]));
    for (const l of payload.reviewLogs ?? []) logMap.set(l.id, l);

    const baseEssays = mode === 'replace' ? [] : memoryState!.essayRecords;
    const essayMap = new Map(baseEssays.map((e) => [e.id, e]));
    for (const e of payload.essayRecords ?? []) essayMap.set(e.id, e);

    memoryState = {
      studyItems: Array.from(itemMap.values()),
      reviewLogs: Array.from(logMap.values()),
      essayRecords: Array.from(essayMap.values()),
      settings: payload.settings
        ? { ...memoryState!.settings, ...payload.settings, id: 'default' }
        : memoryState!.settings,
    };
    persistFallbackToLocalStorage();
    notifyFallbackListeners();
    return {
      items: payload.studyItems.length,
      logs: payload.reviewLogs?.length ?? 0,
      essays: payload.essayRecords?.length ?? 0,
    };
  }

  await db.transaction(
    'rw',
    db.studyItems,
    db.reviewLogs,
    db.essayRecords,
    db.settings,
    async () => {
      if (mode === 'replace') {
        await db.studyItems.clear();
        await db.reviewLogs.clear();
        await db.essayRecords.clear();
      }

      if (payload.studyItems.length > 0) {
        await db.studyItems.bulkPut(payload.studyItems);
      }
      if (Array.isArray(payload.reviewLogs) && payload.reviewLogs.length > 0) {
        await db.reviewLogs.bulkPut(payload.reviewLogs);
      }
      if (Array.isArray(payload.essayRecords) && payload.essayRecords.length > 0) {
        await db.essayRecords.bulkPut(payload.essayRecords);
      }
      if (payload.settings) {
        const current = (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
        await db.settings.put({ ...current, ...payload.settings, id: 'default' });
      }
    },
  );

  return {
    items: payload.studyItems.length,
    logs: payload.reviewLogs?.length ?? 0,
    essays: payload.essayRecords?.length ?? 0,
  };
}

export function computeStudyStreak(logs: ReviewLog[]): {
  currentStreak: number;
  longestStreak: number;
  todayCount: number;
  dailyMap: Map<string, number>;
} {
  const dailyMap = new Map<string, number>();
  for (const log of logs) {
    dailyMap.set(log.dateKey, (dailyMap.get(log.dateKey) ?? 0) + 1);
  }

  const today = new Date();
  const todayKey = toLocalDateKey(today);
  const todayCount = dailyMap.get(todayKey) ?? 0;

  let currentStreak = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!dailyMap.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (dailyMap.has(toLocalDateKey(cursor))) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const sortedDates = Array.from(dailyMap.keys()).sort();
  let longestStreak = 0;
  let run = 0;
  let prevTime: number | null = null;
  for (const key of sortedDates) {
    const [y, m, d] = key.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86_400_000) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevTime = t;
  }

  return { currentStreak, longestStreak, todayCount, dailyMap };
}
