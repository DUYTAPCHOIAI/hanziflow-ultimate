import type { AppSettings, EssayRecord, ReviewLog, StudyItem } from '../types/schema';

export interface SyncStatusResult {
  ok: boolean;
  message: string;
  pushedItems?: number;
  pulledItems?: number;
  pushedLogs?: number;
  pushedEssays?: number;
  timestamp?: number;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  app: 'HanziFlow Ultimate';
  studyItems: StudyItem[];
  reviewLogs: ReviewLog[];
  essayRecords: EssayRecord[];
  settings?: Partial<AppSettings>;
}

interface SupabaseStudyItemRow {
  id: string;
  hanzi: string;
  pinyin: string;
  han_viet: string | null;
  meaning: string;
  category: string;
  type: string;
  pos?: string | null;
  topic?: string | null;
  sub_tag: string;
  radical_breakdown: string | null;
  collocation: string | null;
  example_cn: string;
  example_vi: string;
  grammar_formula: string | null;
  common_mistake_vi: string | null;
  nuance_tag: string | null;
  literal_meaning: string | null;
  figurative_meaning: string | null;
  grammar_role: string | null;
  contrast_pair: StudyItem['contrastPair'] | null;
  fsrs: StudyItem['fsrs'];
  rescue_flag: boolean;
  source: string;
  created_at: number;
  updated_at: number;
}

function toSupabaseRow(item: StudyItem): SupabaseStudyItemRow {
  return {
    id: item.id,
    hanzi: item.hanzi,
    pinyin: item.pinyin,
    han_viet: item.hanViet ?? null,
    meaning: item.meaning,
    category: item.category,
    type: item.type,
    pos: item.pos ?? null,
    topic: item.topic ?? null,
    sub_tag: item.subTag,
    radical_breakdown: item.radicalBreakdown ?? null,
    collocation: item.collocation ?? null,
    example_cn: item.exampleCN,
    example_vi: item.exampleVI,
    grammar_formula: item.grammarFormula ?? null,
    common_mistake_vi: item.commonMistakeVI ?? null,
    nuance_tag: item.nuanceTag ?? null,
    literal_meaning: item.literalMeaning ?? null,
    figurative_meaning: item.figurativeMeaning ?? null,
    grammar_role: item.grammarRole ?? null,
    contrast_pair: item.contrastPair ?? null,
    fsrs: item.fsrs,
    rescue_flag: Boolean(item.rescueFlag),
    source: item.source,
    created_at: item.createdAt,
    updated_at: item.updatedAt ?? item.createdAt,
  };
}

function fromSupabaseRow(row: SupabaseStudyItemRow): StudyItem {
  return {
    id: row.id,
    hanzi: row.hanzi,
    pinyin: row.pinyin,
    hanViet: row.han_viet ?? undefined,
    meaning: row.meaning,
    category: row.category as StudyItem['category'],
    type: row.type as StudyItem['type'],
    pos: row.pos ?? undefined,
    topic: row.topic ?? undefined,
    subTag: row.sub_tag,
    radicalBreakdown: row.radical_breakdown ?? undefined,
    collocation: row.collocation ?? undefined,
    exampleCN: row.example_cn,
    exampleVI: row.example_vi,
    grammarFormula: row.grammar_formula ?? undefined,
    commonMistakeVI: row.common_mistake_vi ?? undefined,
    nuanceTag: (row.nuance_tag as StudyItem['nuanceTag']) ?? undefined,
    literalMeaning: row.literal_meaning ?? undefined,
    figurativeMeaning: row.figurative_meaning ?? undefined,
    grammarRole: row.grammar_role ?? undefined,
    contrastPair: row.contrast_pair ?? undefined,
    fsrs: row.fsrs,
    rescueFlag: row.rescue_flag,
    source: row.source as StudyItem['source'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function cleanUrl(url: string): string {
  return url
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/i, '')
    .replace(/\/+$/, '');
}

function isPublishableKey(apiKey: string): boolean {
  return apiKey.trim().startsWith('sb_publishable_');
}

function buildAuthHeaders(apiKey: string): Record<string, string> {
  const key = apiKey.trim();
  const headers: Record<string, string> = {
    apikey: key,
  };
  // New Supabase Publishable keys (sb_publishable_...) are opaque API keys, not JWTs.
  // Sending them in Authorization: Bearer causes PostgREST JWT validation errors.
  if (!isPublishableKey(key)) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

function buildHeaders(apiKey: string): HeadersInit {
  return {
    ...buildAuthHeaders(apiKey),
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=minimal',
  };
}

export async function testSupabaseConnection(
  supabaseUrl: string,
  anonKey: string,
): Promise<SyncStatusResult> {
  const base = cleanUrl(supabaseUrl);
  const key = anonKey.trim();
  if (!base || !key) {
    return {
      ok: false,
      message: 'Vui lòng nhập đầy đủ Supabase URL và Publishable / Anon Key.',
    };
  }
  try {
    const res = await fetch(`${base}/rest/v1/study_items?select=id&limit=1`, {
      method: 'GET',
      headers: buildAuthHeaders(key),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        message: `Kết nối thất bại (HTTP ${res.status}). Hãy đảm bảo đã chạy /supabase/schema.sql. ${errText.slice(0, 140)}`,
      };
    }
    return {
      ok: true,
      message: `Kết nối Supabase thành công (${isPublishableKey(key) ? 'Publishable Key' : 'JWT Anon Key'})! Sẵn sàng đồng bộ hai chiều.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: `Lỗi mạng khi kết nối Supabase: ${err instanceof Error ? err.message : 'Không xác định'}`,
    };
  }
}

export async function syncWithSupabase(params: {
  supabaseUrl: string;
  anonKey: string;
  localItems: StudyItem[];
  localLogs: ReviewLog[];
  localEssays: EssayRecord[];
  onMergeRemoteItems: (merged: StudyItem[]) => Promise<void>;
}): Promise<SyncStatusResult> {
  const base = cleanUrl(params.supabaseUrl);
  const key = params.anonKey.trim();
  if (!base || !key) {
    return {
      ok: false,
      message: 'Thiếu cấu hình Supabase URL hoặc Publishable / Anon Key.',
    };
  }

  try {
    // 1. Pull remote items
    const pullRes = await fetch(`${base}/rest/v1/study_items?select=*`, {
      method: 'GET',
      headers: buildAuthHeaders(key),
    });
    if (!pullRes.ok) {
      const errBody = await pullRes.text().catch(() => '');
      return {
        ok: false,
        message: `Không thể tải dữ liệu từ Supabase (HTTP ${pullRes.status}). Kiểm tra RLS policy & schema.sql. ${errBody.slice(0, 120)}`,
      };
    }

    const remoteRows = (await pullRes.json()) as SupabaseStudyItemRow[];
    const remoteMap = new Map<string, StudyItem>();
    for (const r of remoteRows) {
      remoteMap.set(r.id, fromSupabaseRow(r));
    }

    const localMap = new Map<string, StudyItem>();
    for (const item of params.localItems) {
      localMap.set(item.id, item);
    }

    const toPush: SupabaseStudyItemRow[] = [];
    const toUpdateLocal: StudyItem[] = [];

    // Reconcile Last-Write-Wins by updatedAt
    for (const local of params.localItems) {
      const remote = remoteMap.get(local.id);
      const localTs = local.updatedAt ?? local.createdAt;
      if (!remote) {
        toPush.push(toSupabaseRow(local));
      } else {
        const remoteTs = remote.updatedAt ?? remote.createdAt;
        if (localTs > remoteTs) {
          toPush.push(toSupabaseRow(local));
        } else if (remoteTs > localTs) {
          toUpdateLocal.push(remote);
        }
      }
    }

    for (const remote of remoteMap.values()) {
      if (!localMap.has(remote.id)) {
        toUpdateLocal.push(remote);
      }
    }

    // 2. Push newer local study_items in chunks of 100
    for (let i = 0; i < toPush.length; i += 100) {
      const batch = toPush.slice(i, i + 100);
      const pushRes = await fetch(`${base}/rest/v1/study_items`, {
        method: 'POST',
        headers: buildHeaders(key),
        body: JSON.stringify(batch),
      });
      if (!pushRes.ok) {
        const body = await pushRes.text().catch(() => '');
        return {
          ok: false,
          message: `Lỗi đẩy study_items lên Supabase (HTTP ${pushRes.status}): ${body.slice(0, 120)}`,
        };
      }
    }

    // 3. Push review logs (upsert ignore duplicates)
    let pushedLogs = 0;
    if (params.localLogs.length > 0) {
      const logRows = params.localLogs.map((l) => ({
        id: l.id,
        item_id: l.itemId,
        date_key: l.dateKey,
        timestamp: l.timestamp,
        rating: l.rating,
        is_correct: l.isCorrect,
        duration_ms: l.durationMs,
        mode: l.mode,
        category: l.category,
      }));
      for (let i = 0; i < logRows.length; i += 200) {
        const res = await fetch(`${base}/rest/v1/review_logs`, {
          method: 'POST',
          headers: buildHeaders(key),
          body: JSON.stringify(logRows.slice(i, i + 200)),
        });
        if (res.ok) pushedLogs += Math.min(200, logRows.length - i);
      }
    }

    // 4. Push essays
    let pushedEssays = 0;
    if (params.localEssays.length > 0) {
      const essayRows = params.localEssays.map((e) => ({
        id: e.id,
        created_at: e.createdAt,
        mode: e.mode,
        prompt_title: e.promptTitle,
        mandatory_words: e.mandatoryWords,
        user_text: e.userText,
        char_count: e.charCount,
        score: e.score,
        hsk_band: e.hskBand ?? null,
        feedback_vi: e.feedbackVI,
        idiom_check: e.idiomCheck ?? null,
        corrected_cn: e.correctedCN,
        native_upgrade_cn: e.nativeUpgradeCN,
      }));
      const res = await fetch(`${base}/rest/v1/essay_records`, {
        method: 'POST',
        headers: buildHeaders(key),
        body: JSON.stringify(essayRows),
      });
      if (res.ok) pushedEssays = essayRows.length;
    }

    // 5. Merge remote changes into IndexedDB
    if (toUpdateLocal.length > 0) {
      await params.onMergeRemoteItems(toUpdateLocal);
    }

    return {
      ok: true,
      message: `Đồng bộ hoàn tất! Đẩy lên ${toPush.length} thẻ, nhận về ${toUpdateLocal.length} thẻ mới/cập nhật.`,
      pushedItems: toPush.length,
      pulledItems: toUpdateLocal.length,
      pushedLogs,
      pushedEssays,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      ok: false,
      message: `Lỗi đồng bộ Supabase: ${err instanceof Error ? err.message : 'Không xác định'}`,
    };
  }
}
