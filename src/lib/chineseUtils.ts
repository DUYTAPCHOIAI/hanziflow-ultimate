import { pinyin } from 'pinyin-pro';
import type { StudyItem } from '../types/schema';

export type ToneNumber = 0 | 1 | 2 | 3 | 4;

export interface ToneCharToken {
  char: string;
  pinyin: string;
  tone: ToneNumber;
  isHanzi: boolean;
}

export interface SegmentedWord {
  segment: string;
  isWordLike: boolean;
  isHanzi: boolean;
  index: number;
}

export interface DiffSegment {
  char: string;
  status: 'correct' | 'wrong' | 'missing' | 'extra';
}

export interface DiffResult {
  segments: DiffSegment[];
  accuracy: number; // 0..100
  isExact: boolean;
  normalizedExpected: string;
  normalizedActual: string;
}

export const HANZI_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/;

export function containsHanzi(text: string): boolean {
  return HANZI_REGEX.test(text);
}

/**
 * Extracts individual Chinese characters (for HanziWriter stroke practice).
 */
export function extractHanziChars(text: string): string[] {
  const seen = new Set<string>();
  const chars: string[] = [];
  for (const ch of Array.from(text)) {
    if (HANZI_REGEX.test(ch) && !seen.has(ch)) {
      seen.add(ch);
      chars.push(ch);
    }
  }
  return chars;
}

/**
 * Generates accented Pinyin automatically using pinyin-pro (used as fallback or for mined words).
 */
export function getAutoPinyin(text: string): string {
  if (!text.trim()) return '';
  return pinyin(text, { toneType: 'symbol', nonZh: 'consecutive' }).trim();
}

/**
 * Splits any Chinese text into per-character tokens with exact tone numbers (0..4) using pinyin-pro.
 * Tone 1: Red, Tone 2: Amber, Tone 3: Emerald, Tone 4: Blue, Tone 0 (Neutral): Slate.
 */
export function getToneColoredChars(text: string): ToneCharToken[] {
  if (!text) return [];
  const chars = Array.from(text);
  const tones = pinyin(text, { pattern: 'num', type: 'array', nonZh: 'spaced' });
  const pyArray = pinyin(text, { toneType: 'symbol', type: 'array', nonZh: 'spaced' });

  // Align strictly per character: pinyin-pro may group nonZh if consecutive, so handle per-char when mixed
  if (tones.length === chars.length && pyArray.length === chars.length) {
    return chars.map((char, i) => {
      const isZh = HANZI_REGEX.test(char);
      const rawTone = isZh ? Number(tones[i]) : 0;
      const tone: ToneNumber =
        rawTone === 1 || rawTone === 2 || rawTone === 3 || rawTone === 4 ? rawTone : 0;
      return {
        char,
        pinyin: isZh ? pyArray[i] : '',
        tone,
        isHanzi: isZh,
      };
    });
  }

  // Fallback per-chunk alignment that preserves multi-char polyphone readings on Hanzi runs
  const result: ToneCharToken[] = [];
  let buffer = '';

  const flushBuffer = () => {
    if (!buffer) return;
    const bufChars = Array.from(buffer);
    const bufTones = pinyin(buffer, { pattern: 'num', type: 'array' });
    const bufPy = pinyin(buffer, { toneType: 'symbol', type: 'array' });
    bufChars.forEach((ch, idx) => {
      const n = Number(bufTones[idx]);
      const tone: ToneNumber = n === 1 || n === 2 || n === 3 || n === 4 ? n : 0;
      result.push({
        char: ch,
        pinyin: bufPy[idx] ?? '',
        tone,
        isHanzi: true,
      });
    });
    buffer = '';
  };

  for (const ch of chars) {
    if (HANZI_REGEX.test(ch)) {
      buffer += ch;
    } else {
      flushBuffer();
      result.push({ char: ch, pinyin: '', tone: 0, isHanzi: false });
    }
  }
  flushBuffer();
  return result;
}

export function getToneClassName(tone: ToneNumber): string {
  switch (tone) {
    case 1:
      return 'tone-1';
    case 2:
      return 'tone-2';
    case 3:
      return 'tone-3';
    case 4:
      return 'tone-4';
    default:
      return 'tone-0';
  }
}

/**
 * Segments Chinese sentence into accurate clickable words using native Intl.Segmenter('zh-CN').
 */
export function segmentChineseSentence(sentence: string): SegmentedWord[] {
  if (!sentence) return [];

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' });
    const out: SegmentedWord[] = [];
    for (const seg of segmenter.segment(sentence)) {
      out.push({
        segment: seg.segment,
        isWordLike: Boolean(seg.isWordLike),
        isHanzi: containsHanzi(seg.segment),
        index: seg.index,
      });
    }
    return out;
  }

  // Graceful fallback if older environment lacks Intl.Segmenter
  return Array.from(sentence).map((ch, idx) => ({
    segment: ch,
    isWordLike: HANZI_REGEX.test(ch),
    isHanzi: HANZI_REGEX.test(ch),
    index: idx,
  }));
}

/**
 * Normalizes full-width / half-width Chinese punctuation, spaces, and case for fair grading.
 */
export function normalizeChineseForGrading(text: string): string {
  return text
    .trim()
    .replace(/[\s\u3000]+/g, '')
    .replace(/[，,、。.！!？?；;：:“”""‘’''（）()【】[\]《》<>—\-…·]/g, '')
    .toLowerCase();
}

/**
 * Computes character-level LCS diff between expected and user-entered Chinese text.
 * Punctuation- and whitespace-tolerant so learners aren't penalized for full-width/half-width symbols.
 */
export function diffChineseStrings(expected: string, actual: string): DiffResult {
  const normExp = normalizeChineseForGrading(expected);
  const normAct = normalizeChineseForGrading(actual);

  const a = Array.from(normExp);
  const b = Array.from(normAct);
  const m = a.length;
  const n = b.length;

  if (m === 0 && n === 0) {
    return {
      segments: [],
      accuracy: 100,
      isExact: true,
      normalizedExpected: normExp,
      normalizedActual: normAct,
    };
  }

  // LCS DP table
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack
  const segments: DiffSegment[] = [];
  let i = m;
  let j = n;
  let matched = 0;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      segments.push({ char: a[i - 1], status: 'correct' });
      matched++;
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      segments.push({ char: b[j - 1], status: 'extra' });
      j--;
    } else {
      segments.push({ char: a[i - 1], status: 'missing' });
      i--;
    }
  }

  segments.reverse();

  // Merge adjacent missing+extra pairs into 'wrong' for cleaner visual UX
  const compact: DiffSegment[] = [];
  for (let k = 0; k < segments.length; k++) {
    const cur = segments[k];
    const next = segments[k + 1];
    if (cur.status === 'extra' && next && next.status === 'missing') {
      compact.push({ char: cur.char, status: 'wrong' });
      compact.push({ char: next.char, status: 'missing' });
      k++;
    } else {
      compact.push(cur);
    }
  }

  const denom = Math.max(m, n, 1);
  const accuracy = Math.round((matched / denom) * 100);

  return {
    segments: compact,
    accuracy,
    isExact: normExp === normAct && m > 0,
    normalizedExpected: normExp,
    normalizedActual: normAct,
  };
}

export interface ClozeQuestion {
  item: StudyItem;
  beforeBlank: string;
  answer: string;
  afterBlank: string;
  hintType: string;
  hintText: string;
}

const GRAMMAR_PARTICLES = ['把', '被', '了', '过', '着', '比', '虽然', '但是', '不仅', '而且', '既然', '尽管', '之所以', '是因为', '与其', '不如', '无论', '除了'];

/**
 * Generates an intelligent context cloze prompt from a StudyItem's example sentence.
 * Masks the target vocab/idiom, or key grammar particles (了, 过, 着, 把, 被...).
 */
export function generateClozeForItem(item: StudyItem): ClozeQuestion | null {
  const sentence = item.exampleCN?.trim();
  if (!sentence) return null;

  // 1. Direct match of item.hanzi in exampleCN (ideal for vocab, idioms, confusables)
  const cleanTarget = item.hanzi.replace(/[。！？，….]/g, '').trim();
  if (cleanTarget.length >= 1 && cleanTarget.length <= 8 && sentence.includes(cleanTarget)) {
    const idx = sentence.indexOf(cleanTarget);
    return {
      item,
      beforeBlank: sentence.slice(0, idx),
      answer: cleanTarget,
      afterBlank: sentence.slice(idx + cleanTarget.length),
      hintType:
        item.type === 'idiom'
          ? 'Thành ngữ (成语)'
          : item.type === 'confusable'
            ? `Từ dễ nhầm (${item.hanzi} / ${item.contrastPair?.partnerHanzi ?? ''})`
            : 'Từ vựng ngữ cảnh',
      hintText: item.meaning,
    };
  }

  // 2. Grammar particles or pattern keywords inside exampleCN
  for (const particle of GRAMMAR_PARTICLES) {
    if (item.hanzi.includes(particle) && sentence.includes(particle)) {
      const idx = sentence.indexOf(particle);
      return {
        item,
        beforeBlank: sentence.slice(0, idx),
        answer: particle,
        afterBlank: sentence.slice(idx + particle.length),
        hintType: 'Trợ từ / Ngữ pháp',
        hintText: `${item.hanzi} — ${item.meaning}`,
      };
    }
  }

  // 3. Fallback: pick a meaningful 2-char Hanzi word from segmented sentence
  const words = segmentChineseSentence(sentence).filter(
    (w) => w.isHanzi && Array.from(w.segment).length >= 2,
  );
  if (words.length > 0) {
    const chosen = words[Math.floor(words.length / 2)];
    return {
      item,
      beforeBlank: sentence.slice(0, chosen.index),
      answer: chosen.segment,
      afterBlank: sentence.slice(chosen.index + chosen.segment.length),
      hintType: 'Điền từ trong câu',
      hintText: item.exampleVI,
    };
  }

  return null;
}

export function countChineseChars(text: string): number {
  let count = 0;
  for (const ch of Array.from(text)) {
    if (HANZI_REGEX.test(ch)) count++;
  }
  return count;
}
