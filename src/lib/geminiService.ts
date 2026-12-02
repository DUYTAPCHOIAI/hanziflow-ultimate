import { getAutoPinyin } from './chineseUtils';

export const GEMINI_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_FALLBACK_MODEL = 'gemini-3-flash-preview';
const GEMINI_MODEL_CHAIN = [GEMINI_PRIMARY_MODEL, GEMINI_FALLBACK_MODEL] as const;

function getGeminiEndpoint(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    message?: string;
    code?: number;
    status?: string;
  };
}

function stripJsonFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function isInvalidApiKeyError(status: number, detail: string): boolean {
  if (status === 401) return true;
  return /api[_\s-]*key.*(invalid|expired|not\s*valid)|invalid\s+api\s+key/i.test(detail);
}

function shouldFallbackModel(status: number, detail: string): boolean {
  if (isInvalidApiKeyError(status, detail)) return false;
  if (status === 404 || status === 429 || status === 503) return true;
  if (status === 400 || status === 403) {
    return /model|not\s*found|not\s*supported|deprecated|no\s*longer|unavailable|permission|access|quota/i.test(
      detail,
    );
  }
  return false;
}

async function callGeminiJSON<T>(apiKey: string, prompt: string): Promise<T> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error(
      'Chưa cấu hình Gemini API Key. Vui lòng vào mục Cài đặt để nhập khóa Google Gemini API miễn phí của bạn.',
    );
  }

  let lastError: Error | null = null;

  for (let i = 0; i < GEMINI_MODEL_CHAIN.length; i++) {
    const model = GEMINI_MODEL_CHAIN[i];
    const hasNext = i < GEMINI_MODEL_CHAIN.length - 1;

    const res = await fetch(`${getGeminiEndpoint(model)}?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: 'application/json',
        },
      }),
    });

    const data = (await res.json().catch(() => ({}))) as GeminiResponsePayload;

    if (!res.ok) {
      const detail = data.error?.message ?? `HTTP ${res.status}`;

      if (hasNext && shouldFallbackModel(res.status, detail)) {
        console.warn(
          `Gemini model "${model}" failed (${res.status}: ${detail}), falling back to "${GEMINI_MODEL_CHAIN[i + 1]}"...`,
        );
        continue;
      }

      if (isInvalidApiKeyError(res.status, detail) || res.status === 403) {
        lastError = new Error(
          `Gemini API Key không hợp lệ hoặc chưa được cấp quyền cho model ${model} (${detail}).`,
        );
      } else if (res.status === 429) {
        lastError = new Error(
          'Đã chạm giới hạn tốc độ (Rate Limit) của Gemini API. Vui lòng chờ 15 giây rồi thử lại.',
        );
      } else {
        lastError = new Error(`Lỗi gọi Gemini API (${model}): ${detail}`);
      }
      break;
    }

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      if (hasNext) continue;
      throw new Error('Gemini không trả về nội dung. Vui lòng thử lại.');
    }

    try {
      return JSON.parse(stripJsonFences(rawText)) as T;
    } catch {
      if (hasNext) continue;
      throw new Error('Không thể phân tích JSON từ phản hồi của Gemini. Vui lòng thử lại.');
    }
  }

  throw lastError ?? new Error('Không thể kết nối tới Gemini API. Vui lòng thử lại.');
}

export interface SentenceEvaluationResult {
  score: number; // 1-10
  grammarScore: number; // 1-10
  naturalnessScore: number; // 1-10
  keywordsUsed: Array<{ word: string; usedCorrectly: boolean; note: string }>;
  feedbackVI: string;
  correctedCN: string;
  nativeUpgradeCN: string;
}

export async function evaluateSentenceWithAI(params: {
  apiKey: string;
  mandatoryWords: string[];
  userSentence: string;
}): Promise<SentenceEvaluationResult> {
  const prompt = `Bạn là chuyên gia giảng dạy tiếng Trung HSK 3.0 dành cho người Việt.
Học viên được yêu cầu đặt câu tiếng Trung sử dụng các từ khóa bắt buộc: ${params.mandatoryWords.join(', ')}.
Câu của học viên: "${params.userSentence}"

Hãy chấm điểm và giải thích chi tiết bằng tiếng Việt (nhấn mạnh lỗi ngữ pháp kiểu tiếng Việt nếu có).
Trả về JSON đúng cấu trúc sau:
{
  "score": <số từ 1 đến 10, điểm tổng>,
  "grammarScore": <số từ 1 đến 10>,
  "naturalnessScore": <số từ 1 đến 10>,
  "keywordsUsed": [
    { "word": "<từ khóa>", "usedCorrectly": <true/false>, "note": "<nhận xét ngắn bằng tiếng Việt>" }
  ],
  "feedbackVI": "<nhận xét chi tiết lỗi sai ngữ pháp, sắc thái từ vựng và gợi ý sửa bằng tiếng Việt>",
  "correctedCN": "<câu tiếng Trung đã sửa chuẩn ngữ pháp, giữ sát ý học viên>",
  "nativeUpgradeCN": "<phiên bản nâng cấp tự nhiên như người bản xứ>"
}`;

  return callGeminiJSON<SentenceEvaluationResult>(params.apiKey, prompt);
}

export interface EssayEvaluationResult {
  score: number; // 1-10
  hskBand: string; // e.g. "HSK 4+ (Khá)" / "HSK 5 (Giỏi)"
  idiomCheck: string;
  feedbackVI: string;
  correctedCN: string;
  nativeUpgradeCN: string;
}

export async function evaluateEssayWithAI(params: {
  apiKey: string;
  topicTitle: string;
  mandatoryIdioms: string[];
  userEssay: string;
}): Promise<EssayEvaluationResult> {
  const prompt = `Bạn là giám khảo chấm thi viết HSK 4–5 chuẩn HSK 3.0, giàu kinh nghiệm sửa bài cho học viên Việt Nam.
Đề bài: "${params.topicTitle}"
Thành ngữ (成语) bắt buộc phải vận dụng: ${params.mandatoryIdioms.join(', ')}
Bài viết của học viên:
"""
${params.userEssay}
"""

Hãy đánh giá toàn diện bằng tiếng Việt:
1. Chấm band điểm HSK (ví dụ: "HSK 4 (Trung bình khá)", "HSK 4+ (Khá)", "HSK 5 (Tốt)", "HSK 5+ (Xuất sắc)") và thang điểm 1–10.
2. Kiểm tra riêng từng thành ngữ bắt buộc: có dùng đúng ngữ cảnh, đúng chức năng ngữ pháp (vị ngữ/định ngữ/trạng ngữ) không?
3. Chỉ rõ lỗi ngữ pháp, kết hợp từ (collocation), lỗi dịch từng chữ từ tiếng Việt sang tiếng Trung.
4. Viết lại phiên bản đã sửa chuẩn xác (correctedCN) và phiên bản nâng band như bài mẫu bản xứ (nativeUpgradeCN, khoảng 100–160 chữ Hán).

Trả về JSON đúng cấu trúc sau:
{
  "score": <số từ 1 đến 10>,
  "hskBand": "<chuỗi đánh giá Band HSK>",
  "idiomCheck": "<nhận xét chi tiết cách dùng từng thành ngữ bắt buộc bằng tiếng Việt>",
  "feedbackVI": "<phân tích chi tiết điểm mạnh, lỗi sai cần sửa và mẹo nâng band bằng tiếng Việt>",
  "correctedCN": "<bài viết tiếng Trung đã sửa sạch lỗi>",
  "nativeUpgradeCN": "<bài viết tiếng Trung mẫu nâng band HSK 5 bản xứ>"
}`;

  return callGeminiJSON<EssayEvaluationResult>(params.apiKey, prompt);
}

export interface EnrichableVocabRow {
  hanzi: string;
  pinyin?: string;
  hanViet?: string;
  meaning?: string;
  pos?: string;
  topic?: string;
  collocation?: string;
  exampleCN?: string;
  exampleVI?: string;
}

export interface EnrichedVocabResult {
  hanzi: string;
  pinyin: string;
  hanViet: string;
  meaning: string;
  pos: string;
  topic: string;
  collocation: string;
  exampleCN: string;
  exampleVI: string;
}

const STANDARD_TOPIC_LIST = [
  'Học tập & Thi cử',
  'Công việc & Kinh doanh',
  'Giao tiếp & Xã hội',
  'Đời sống & Gia đình',
  'Du lịch & Di chuyển',
  'Tâm lý & Cảm xúc',
  'Kinh tế & Công nghệ',
  'Nghị lực & Phát triển',
  'Thời gian & Quản lý',
];

/**
 * Batch-enriches missing Pinyin, Hán-Việt, Meaning, Part of Speech (pos), Topic, Collocation,
 * and Example sentences with chunking (batch of 8) and gentle pacing.
 */
export async function enrichVocabBatchWithAI(params: {
  apiKey: string;
  rows: EnrichableVocabRow[];
  onProgress?: (completed: number, total: number) => void;
}): Promise<EnrichedVocabResult[]> {
  const BATCH_SIZE = 8;
  const results: EnrichedVocabResult[] = [];
  const total = params.rows.length;

  for (let i = 0; i < total; i += BATCH_SIZE) {
    const batch = params.rows.slice(i, i + BATCH_SIZE);
    const prompt = `Bạn là từ điển Hán-Việt và giảng viên tiếng Trung chuẩn HSK 3.0.
Hãy bổ sung đầy đủ các trường còn trống cho danh sách từ tiếng Trung sau đây (giữ nguyên các trường đã có sẵn nếu hợp lý, chỉ điền đầy đủ những trường trống):
${JSON.stringify(batch)}

Yêu cầu bắt buộc:
- pinyin: có dấu thanh điệu chuẩn (ví dụ: "xuéxí").
- hanViet: âm Hán-Việt chuẩn xác (ví dụ: "Học tập").
- meaning: nghĩa tiếng Việt súc tích, rõ ràng.
- pos: Từ loại tiếng Việt chuẩn xác (chọn trong: "Danh từ", "Động từ", "Tính từ", "Phó từ", "Liên từ", "Giới từ", "Lượng từ", "Trợ từ", "Thành ngữ", "Cấu trúc", "Khẩu ngữ", "Cụm từ", hoặc ghép như "Động từ / Danh từ").
- topic: 1 chủ đề thực tế sát nghĩa nhất (ưu tiên chọn trong: ${STANDARD_TOPIC_LIST.join(', ')}).
- collocation: 2–3 cụm từ cố định hay dùng, ngăn cách bởi " / ".
- exampleCN: 1 câu ví dụ tiếng Trung tự nhiên, có chứa từ mục tiêu.
- exampleVI: dịch tiếng Việt tự nhiên cho exampleCN.

Trả về JSON dạng mảng:
{
  "items": [
    {
      "hanzi": "...",
      "pinyin": "...",
      "hanViet": "...",
      "meaning": "...",
      "pos": "...",
      "topic": "...",
      "collocation": "...",
      "exampleCN": "...",
      "exampleVI": "..."
    }
  ]
}`;

    const response = await callGeminiJSON<{ items: EnrichedVocabResult[] }>(params.apiKey, prompt);
    const byHanzi = new Map<string, EnrichedVocabResult>();
    for (const item of response.items ?? []) {
      byHanzi.set(item.hanzi.trim(), item);
    }

    for (const orig of batch) {
      const enriched = byHanzi.get(orig.hanzi.trim());
      results.push({
        hanzi: orig.hanzi.trim(),
        pinyin: orig.pinyin?.trim() || enriched?.pinyin || getAutoPinyin(orig.hanzi),
        hanViet: orig.hanViet?.trim() || enriched?.hanViet || '',
        meaning: orig.meaning?.trim() || enriched?.meaning || '',
        pos: orig.pos?.trim() || enriched?.pos || '',
        topic: orig.topic?.trim() || enriched?.topic || '',
        collocation: orig.collocation?.trim() || enriched?.collocation || '',
        exampleCN: orig.exampleCN?.trim() || enriched?.exampleCN || '',
        exampleVI: orig.exampleVI?.trim() || enriched?.exampleVI || '',
      });
    }

    params.onProgress?.(Math.min(i + BATCH_SIZE, total), total);

    if (i + BATCH_SIZE < total) {
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }

  return results;
}

export interface TopicTagInput {
  id: string;
  hanzi: string;
  meaning: string;
  type: string;
  pos?: string;
}

export interface TopicTagResult {
  id: string;
  topic: string;
  pos: string;
}

/**
 * Batch-classifies cards into practical thematic topics (and fills missing Part of Speech)
 * using gemini-3.5-flash-lite with automatic fallback to gemini-3-flash-preview.
 */
export async function classifyTopicsBatchWithAI(params: {
  apiKey: string;
  items: TopicTagInput[];
  onProgress?: (completed: number, total: number) => void;
}): Promise<TopicTagResult[]> {
  const BATCH_SIZE = 15;
  const results: TopicTagResult[] = [];
  const total = params.items.length;

  for (let i = 0; i < total; i += BATCH_SIZE) {
    const batch = params.items.slice(i, i + BATCH_SIZE);
    const prompt = `Bạn là chuyên gia biên soạn giáo trình tiếng Trung HSK 3.0 cho người Việt.
Hãy phân loại chủ đề thực tế ("topic") và xác định Từ loại chuẩn ("pos") cho từng thẻ học sau:
${JSON.stringify(batch)}

Danh sách chủ đề chuẩn (ưu tiên chọn chính xác 1 chủ đề sát nhất):
${STANDARD_TOPIC_LIST.map((t) => `- ${t}`).join('\n')}

Từ loại chuẩn ("pos"): Danh từ, Động từ, Tính từ, Phó từ, Liên từ, Giới từ, Lượng từ, Trợ từ, Thành ngữ, Cấu trúc, Khẩu ngữ, Cụm từ (có thể ghép như "Động từ / Danh từ" nếu đa từ loại).

Trả về JSON đúng định dạng:
{
  "results": [
    { "id": "<giữ nguyên id đầu vào>", "topic": "<1 chủ đề chuẩn>", "pos": "<từ loại chuẩn>" }
  ]
}`;

    const response = await callGeminiJSON<{ results: TopicTagResult[] }>(params.apiKey, prompt);
    const byId = new Map<string, TopicTagResult>();
    for (const r of response.results ?? []) {
      byId.set(r.id, r);
    }

    for (const orig of batch) {
      const hit = byId.get(orig.id);
      if (hit) {
        results.push({
          id: orig.id,
          topic: hit.topic?.trim() || 'Đời sống & Gia đình',
          pos: orig.pos?.trim() || hit.pos?.trim() || '',
        });
      }
    }

    params.onProgress?.(Math.min(i + BATCH_SIZE, total), total);

    if (i + BATCH_SIZE < total) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  return results;
}

export interface QuickLookupResult {
  hanzi: string;
  pinyin: string;
  hanViet: string;
  pos: string;
  meaning: string;
  collocation: string;
}

export async function lookupMinedWordWithAI(
  apiKey: string,
  word: string,
  contextSentence: string,
): Promise<QuickLookupResult> {
  const prompt = `Tra nhanh từ tiếng Trung "${word}" xuất hiện trong câu "${contextSentence}" cho người học Việt Nam.
Trả về JSON đúng định dạng:
{
  "hanzi": "${word}",
  "pinyin": "<pinyin có dấu thanh điệu>",
  "hanViet": "<âm Hán-Việt>",
  "pos": "<từ loại tiếng Việt, ví dụ: Động từ, Danh từ, Tính từ, Phó từ...>",
  "meaning": "<nghĩa tiếng Việt ngắn gọn đúng ngữ cảnh>",
  "collocation": "<2 cụm từ đi kèm hay gặp>"
}`;
  return callGeminiJSON<QuickLookupResult>(apiKey, prompt);
}
