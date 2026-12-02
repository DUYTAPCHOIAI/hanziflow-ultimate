import { createInitialFSRS } from '../lib/fsrsEngine';
import type { StudyItem } from '../types/schema';
import { BUSINESS_SEED_ITEMS } from './businessSeed';
import { CONFUSABLE_SEED_ITEMS } from './confusableSeed';
import { HSK_SEED_ITEMS, type SeedItemDraft } from './hskSeed';
import { IDIOM_SEED_ITEMS } from './idiomSeed';
import { SPOKEN_SEED_ITEMS } from './spokenSeed';

/**
 * Curated Part of Speech (Từ loại) and Real-World Topic (Chủ đề) metadata
 * for all 106 pre-seeded items.
 */
export const SEED_POS_TOPIC_MAP: Record<string, { pos: string; topic: string }> = {
  // HSK 1
  'hsk1-v01': { pos: 'Động từ', topic: 'Học tập & Thi cử' },
  'hsk1-v02': { pos: 'Danh từ', topic: 'Giao tiếp & Xã hội' },
  'hsk1-v03': { pos: 'Động từ / Danh từ', topic: 'Công việc & Kinh doanh' },
  'hsk1-v04': { pos: 'Danh từ', topic: 'Thời gian & Quản lý' },
  'hsk1-v05': { pos: 'Động từ', topic: 'Tâm lý & Cảm xúc' },
  'hsk1-v06': { pos: 'Động từ', topic: 'Học tập & Thi cử' },
  'hsk1-g01': { pos: 'Giới từ / Cấu trúc', topic: 'Đời sống & Gia đình' },
  'hsk1-g02': { pos: 'Trợ từ / Cấu trúc', topic: 'Giao tiếp & Xã hội' },
  'hsk1-g03': { pos: 'Trợ từ', topic: 'Học tập & Thi cử' },

  // HSK 2
  'hsk2-v01': { pos: 'Danh từ / Động từ', topic: 'Đời sống & Gia đình' },
  'hsk2-v02': { pos: 'Động từ / Danh từ', topic: 'Nghị lực & Phát triển' },
  'hsk2-v03': { pos: 'Động từ / Danh từ', topic: 'Đời sống & Gia đình' },
  'hsk2-v04': { pos: 'Động từ / Danh từ', topic: 'Giao tiếp & Xã hội' },
  'hsk2-v05': { pos: 'Phó từ / Động từ', topic: 'Công việc & Kinh doanh' },
  'hsk2-v06': { pos: 'Tính từ', topic: 'Giao tiếp & Xã hội' },
  'hsk2-g01': { pos: 'Giới từ / Cấu trúc', topic: 'Đời sống & Gia đình' },
  'hsk2-g02': { pos: 'Liên từ / Cấu trúc', topic: 'Học tập & Thi cử' },
  'hsk2-g03': { pos: 'Trợ từ', topic: 'Du lịch & Di chuyển' },

  // HSK 3
  'hsk3-v01': { pos: 'Động từ', topic: 'Công việc & Kinh doanh' },
  'hsk3-v02': { pos: 'Động từ', topic: 'Nghị lực & Phát triển' },
  'hsk3-v03': { pos: 'Động từ', topic: 'Học tập & Thi cử' },
  'hsk3-v04': { pos: 'Động từ', topic: 'Nghị lực & Phát triển' },
  'hsk3-v05': { pos: 'Tính từ', topic: 'Tâm lý & Cảm xúc' },
  'hsk3-v06': { pos: 'Tính từ', topic: 'Công việc & Kinh doanh' },
  'hsk3-g01': { pos: 'Giới từ / Cấu trúc', topic: 'Công việc & Kinh doanh' },
  'hsk3-g02': { pos: 'Phó từ / Cấu trúc', topic: 'Du lịch & Di chuyển' },
  'hsk3-g03': { pos: 'Giới từ / Cấu trúc', topic: 'Học tập & Thi cử' },

  // HSK 4
  'hsk4-v01': { pos: 'Danh từ', topic: 'Công việc & Kinh doanh' },
  'hsk4-v02': { pos: 'Động từ', topic: 'Học tập & Thi cử' },
  'hsk4-v03': { pos: 'Động từ', topic: 'Nghị lực & Phát triển' },
  'hsk4-v04': { pos: 'Tính từ', topic: 'Kinh tế & Công nghệ' },
  'hsk4-v05': { pos: 'Động từ', topic: 'Giao tiếp & Xã hội' },
  'hsk4-v06': { pos: 'Động từ', topic: 'Công việc & Kinh doanh' },
  'hsk4-g01': { pos: 'Liên từ / Cấu trúc', topic: 'Kinh tế & Công nghệ' },
  'hsk4-g02': { pos: 'Liên từ / Cấu trúc', topic: 'Học tập & Thi cử' },
  'hsk4-g03': { pos: 'Liên từ / Cấu trúc', topic: 'Tâm lý & Cảm xúc' },

  // HSK 5
  'hsk5-v01': { pos: 'Danh từ', topic: 'Kinh tế & Công nghệ' },
  'hsk5-v02': { pos: 'Động từ', topic: 'Nghị lực & Phát triển' },
  'hsk5-v03': { pos: 'Động từ', topic: 'Đời sống & Gia đình' },
  'hsk5-v04': { pos: 'Động từ', topic: 'Nghị lực & Phát triển' },
  'hsk5-v05': { pos: 'Động từ', topic: 'Kinh tế & Công nghệ' },
  'hsk5-v06': { pos: 'Động từ', topic: 'Tâm lý & Cảm xúc' },
  'hsk5-g01': { pos: 'Liên từ / Cấu trúc', topic: 'Học tập & Thi cử' },
  'hsk5-g02': { pos: 'Liên từ / Cấu trúc', topic: 'Nghị lực & Phát triển' },
  'hsk5-g03': { pos: 'Liên từ / Cấu trúc', topic: 'Kinh tế & Công nghệ' },

  // Business (15)
  'biz-01': { pos: 'Động từ', topic: 'Công việc & Kinh doanh' },
  'biz-02': { pos: 'Động từ', topic: 'Công việc & Kinh doanh' },
  'biz-03': { pos: 'Động từ', topic: 'Công việc & Kinh doanh' },
  'biz-04': { pos: 'Động từ / Danh từ', topic: 'Công việc & Kinh doanh' },
  'biz-05': { pos: 'Động từ', topic: 'Công việc & Kinh doanh' },
  'biz-06': { pos: 'Danh từ', topic: 'Thời gian & Quản lý' },
  'biz-07': { pos: 'Động từ', topic: 'Thời gian & Quản lý' },
  'biz-08': { pos: 'Danh từ', topic: 'Công việc & Kinh doanh' },
  'biz-09': { pos: 'Động từ', topic: 'Công việc & Kinh doanh' },
  'biz-10': { pos: 'Động từ', topic: 'Công việc & Kinh doanh' },
  'biz-11': { pos: 'Động từ', topic: 'Công việc & Kinh doanh' },
  'biz-12': { pos: 'Danh từ / Động từ', topic: 'Công việc & Kinh doanh' },
  'biz-13': { pos: 'Cụm từ', topic: 'Công việc & Kinh doanh' },
  'biz-14': { pos: 'Danh từ', topic: 'Kinh tế & Công nghệ' },
  'biz-15': { pos: 'Cụm từ', topic: 'Công việc & Kinh doanh' },

  // Spoken (20)
  'spk-01': { pos: 'Khẩu ngữ', topic: 'Du lịch & Di chuyển' },
  'spk-02': { pos: 'Khẩu ngữ', topic: 'Đời sống & Gia đình' },
  'spk-03': { pos: 'Khẩu ngữ', topic: 'Đời sống & Gia đình' },
  'spk-04': { pos: 'Khẩu ngữ', topic: 'Đời sống & Gia đình' },
  'spk-05': { pos: 'Khẩu ngữ', topic: 'Du lịch & Di chuyển' },
  'spk-06': { pos: 'Khẩu ngữ', topic: 'Giao tiếp & Xã hội' },
  'spk-07': { pos: 'Khẩu ngữ', topic: 'Giao tiếp & Xã hội' },
  'spk-08': { pos: 'Khẩu ngữ', topic: 'Giao tiếp & Xã hội' },
  'spk-09': { pos: 'Khẩu ngữ', topic: 'Giao tiếp & Xã hội' },
  'spk-10': { pos: 'Khẩu ngữ', topic: 'Đời sống & Gia đình' },
  'spk-11': { pos: 'Khẩu ngữ', topic: 'Giao tiếp & Xã hội' },
  'spk-12': { pos: 'Khẩu ngữ', topic: 'Giao tiếp & Xã hội' },
  'spk-13': { pos: 'Khẩu ngữ', topic: 'Giao tiếp & Xã hội' },
  'spk-14': { pos: 'Khẩu ngữ', topic: 'Giao tiếp & Xã hội' },
  'spk-15': { pos: 'Khẩu ngữ', topic: 'Công việc & Kinh doanh' },
  'spk-16': { pos: 'Khẩu ngữ', topic: 'Giao tiếp & Xã hội' },
  'spk-17': { pos: 'Khẩu ngữ', topic: 'Công việc & Kinh doanh' },
  'spk-18': { pos: 'Khẩu ngữ', topic: 'Công việc & Kinh doanh' },
  'spk-19': { pos: 'Khẩu ngữ', topic: 'Tâm lý & Cảm xúc' },
  'spk-20': { pos: 'Khẩu ngữ', topic: 'Công việc & Kinh doanh' },

  // Idioms (16)
  'idm-01': { pos: 'Thành ngữ', topic: 'Nghị lực & Phát triển' },
  'idm-02': { pos: 'Thành ngữ', topic: 'Nghị lực & Phát triển' },
  'idm-03': { pos: 'Thành ngữ', topic: 'Nghị lực & Phát triển' },
  'idm-04': { pos: 'Thành ngữ', topic: 'Nghị lực & Phát triển' },
  'idm-05': { pos: 'Thành ngữ', topic: 'Thời gian & Quản lý' },
  'idm-06': { pos: 'Thành ngữ', topic: 'Thời gian & Quản lý' },
  'idm-07': { pos: 'Thành ngữ', topic: 'Thời gian & Quản lý' },
  'idm-08': { pos: 'Thành ngữ', topic: 'Thời gian & Quản lý' },
  'idm-09': { pos: 'Thành ngữ', topic: 'Giao tiếp & Xã hội' },
  'idm-10': { pos: 'Thành ngữ', topic: 'Đời sống & Gia đình' },
  'idm-11': { pos: 'Thành ngữ', topic: 'Giao tiếp & Xã hội' },
  'idm-12': { pos: 'Thành ngữ', topic: 'Công việc & Kinh doanh' },
  'idm-13': { pos: 'Thành ngữ', topic: 'Kinh tế & Công nghệ' },
  'idm-14': { pos: 'Thành ngữ', topic: 'Kinh tế & Công nghệ' },
  'idm-15': { pos: 'Thành ngữ', topic: 'Kinh tế & Công nghệ' },
  'idm-16': { pos: 'Thành ngữ', topic: 'Công việc & Kinh doanh' },

  // Confusables (10)
  'conf-01': { pos: 'Danh từ / Phó từ', topic: 'Thời gian & Quản lý' },
  'conf-02': { pos: 'Động từ', topic: 'Tâm lý & Cảm xúc' },
  'conf-03': { pos: 'Phó từ', topic: 'Học tập & Thi cử' },
  'conf-04': { pos: 'Phó từ', topic: 'Công việc & Kinh doanh' },
  'conf-05': { pos: 'Động từ', topic: 'Giao tiếp & Xã hội' },
  'conf-06': { pos: 'Phó từ / Tính từ', topic: 'Đời sống & Gia đình' },
  'conf-07': { pos: 'Phó từ', topic: 'Đời sống & Gia đình' },
  'conf-08': { pos: 'Danh từ', topic: 'Công việc & Kinh doanh' },
  'conf-09': { pos: 'Tính từ', topic: 'Đời sống & Gia đình' },
  'conf-10': { pos: 'Phó từ', topic: 'Học tập & Thi cử' },
};

export const ALL_SEED_DRAFTS: SeedItemDraft[] = [
  ...HSK_SEED_ITEMS,
  ...BUSINESS_SEED_ITEMS,
  ...SPOKEN_SEED_ITEMS,
  ...IDIOM_SEED_ITEMS,
  ...CONFUSABLE_SEED_ITEMS,
];

/**
 * Hydrates all 106 seed items with fresh FSRS-5 card state, Part of Speech (pos), and Topic.
 */
export function buildSeedStudyItems(baseTimestamp: number = Date.now()): StudyItem[] {
  const now = new Date(baseTimestamp);
  return ALL_SEED_DRAFTS.map((draft, idx) => {
    const meta = SEED_POS_TOPIC_MAP[draft.id];
    return {
      ...draft,
      pos: draft.pos ?? meta?.pos,
      topic: draft.topic ?? meta?.topic,
      fsrs: createInitialFSRS(now),
      createdAt: baseTimestamp - (ALL_SEED_DRAFTS.length - idx) * 1000,
      updatedAt: baseTimestamp,
      source: 'seed',
      rescueFlag: false,
    };
  });
}

export {
  HSK_SEED_ITEMS,
  BUSINESS_SEED_ITEMS,
  SPOKEN_SEED_ITEMS,
  IDIOM_SEED_ITEMS,
  CONFUSABLE_SEED_ITEMS,
};
