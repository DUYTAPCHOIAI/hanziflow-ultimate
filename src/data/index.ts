import { createInitialFSRS } from '../lib/fsrsEngine';
import type { StudyItem } from '../types/schema';
import { BUSINESS_SEED_ITEMS } from './businessSeed';
import { CONFUSABLE_SEED_ITEMS } from './confusableSeed';
import { HSK_SEED_ITEMS, type SeedItemDraft } from './hskSeed';
import { IDIOM_SEED_ITEMS } from './idiomSeed';
import { SPOKEN_SEED_ITEMS } from './spokenSeed';

export const ALL_SEED_DRAFTS: SeedItemDraft[] = [
  ...HSK_SEED_ITEMS,
  ...BUSINESS_SEED_ITEMS,
  ...SPOKEN_SEED_ITEMS,
  ...IDIOM_SEED_ITEMS,
  ...CONFUSABLE_SEED_ITEMS,
];

/**
 * Hydrates all 106 seed items with fresh FSRS-5 card state for initial Dexie seeding.
 */
export function buildSeedStudyItems(baseTimestamp: number = Date.now()): StudyItem[] {
  const now = new Date(baseTimestamp);
  return ALL_SEED_DRAFTS.map((draft, idx) => ({
    ...draft,
    fsrs: createInitialFSRS(now),
    createdAt: baseTimestamp - (ALL_SEED_DRAFTS.length - idx) * 1000,
    updatedAt: baseTimestamp,
    source: 'seed',
    rescueFlag: false,
  }));
}

export {
  HSK_SEED_ITEMS,
  BUSINESS_SEED_ITEMS,
  SPOKEN_SEED_ITEMS,
  IDIOM_SEED_ITEMS,
  CONFUSABLE_SEED_ITEMS,
};
