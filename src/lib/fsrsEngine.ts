import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type { FSRSCardData, FSRSRating, FSRSState, StudyItem } from '../types/schema';

export function createInitialFSRS(now: Date = new Date()): FSRSCardData {
  const empty = createEmptyCard(now);
  return cardToData(empty);
}

function dataToCard(data: FSRSCardData): Card {
  return {
    due: new Date(data.due),
    stability: data.stability,
    difficulty: data.difficulty,
    elapsed_days: data.elapsed_days,
    scheduled_days: data.scheduled_days,
    learning_steps: data.learning_steps ?? 0,
    reps: data.reps,
    lapses: data.lapses,
    state: data.state as State,
    last_review: data.last_review ? new Date(data.last_review) : undefined,
  };
}

function cardToData(card: Card): FSRSCardData {
  return {
    due: card.due.getTime(),
    stability: Number(card.stability.toFixed(4)),
    difficulty: Number(card.difficulty.toFixed(4)),
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps ?? 0,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state as FSRSState,
    last_review: card.last_review ? card.last_review.getTime() : undefined,
  };
}

function ratingToGrade(rating: FSRSRating): Grade {
  switch (rating) {
    case 1:
      return Rating.Again;
    case 2:
      return Rating.Hard;
    case 3:
      return Rating.Good;
    case 4:
      return Rating.Easy;
  }
}

export function getScheduler(targetRetention: number = 0.9) {
  const clamped = Math.min(0.97, Math.max(0.8, targetRetention));
  const params = generatorParameters({
    request_retention: clamped,
    enable_fuzz: true,
    enable_short_term: true,
  });
  return fsrs(params);
}

export function scheduleFSRS(
  current: FSRSCardData,
  rating: FSRSRating,
  targetRetention: number = 0.9,
  now: Date = new Date(),
): FSRSCardData {
  const scheduler = getScheduler(targetRetention);
  const card = dataToCard(current);
  const grade = ratingToGrade(rating);
  const result = scheduler.next(card, now, grade);
  return cardToData(result.card);
}

export interface IntervalPreview {
  rating: FSRSRating;
  label: string;
  intervalText: string;
  nextDue: number;
}

export function previewIntervals(
  current: FSRSCardData,
  targetRetention: number = 0.9,
  now: Date = new Date(),
): Record<FSRSRating, IntervalPreview> {
  const scheduler = getScheduler(targetRetention);
  const card = dataToCard(current);
  const recordLog = scheduler.repeat(card, now);

  const build = (rating: FSRSRating, grade: Grade, label: string): IntervalPreview => {
    const nextCard = recordLog[grade].card;
    const diffMs = Math.max(0, nextCard.due.getTime() - now.getTime());
    return {
      rating,
      label,
      intervalText: formatDurationVI(diffMs),
      nextDue: nextCard.due.getTime(),
    };
  };

  return {
    1: build(1, Rating.Again, 'Quên'),
    2: build(2, Rating.Hard, 'Khó'),
    3: build(3, Rating.Good, 'Tốt'),
    4: build(4, Rating.Easy, 'Dễ'),
  };
}

export function formatDurationVI(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 1) return '< 1 phút';
  if (mins < 60) return `${mins} phút`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} giờ`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} ngày`;
  const months = Number((days / 30).toFixed(1));
  if (months < 12) return `${months} tháng`;
  const years = Number((days / 365).toFixed(1));
  return `${years} năm`;
}

/**
 * Estimates current Retrievability (0..1) using FSRS power forgetting curve.
 */
export function getRetrievability(
  data: FSRSCardData,
  now: Date = new Date(),
): number {
  if (data.state === 0 || !data.last_review || data.stability <= 0) {
    return 0;
  }
  const elapsedDays = Math.max(0, (now.getTime() - data.last_review) / 86_400_000);
  const factor = 19 / 81;
  const decay = -0.5;
  const r = Math.pow(1 + (factor * elapsedDays) / data.stability, decay);
  return Math.max(0, Math.min(1, r));
}

export function isItemDue(item: StudyItem, nowMs: number = Date.now()): boolean {
  return item.fsrs.state !== 0 && item.fsrs.due <= nowMs;
}

export function isItemNew(item: StudyItem): boolean {
  return item.fsrs.state === 0;
}

export function isItemMastered(item: StudyItem): boolean {
  return item.fsrs.state === 2 && item.fsrs.stability >= 14;
}

export function isItemWeak(item: StudyItem): boolean {
  return Boolean(item.rescueFlag) || item.fsrs.lapses >= 2 || (item.fsrs.state === 3 && item.fsrs.lapses >= 1);
}

export function getStateLabelVI(state: FSRSState): string {
  switch (state) {
    case 0:
      return 'Thẻ mới';
    case 1:
      return 'Đang học';
    case 2:
      return 'Ôn tập';
    case 3:
      return 'Học lại';
  }
}

export interface ForecastDay {
  dayLabel: string;
  dateKey: string;
  dueCount: number;
  isToday: boolean;
}

export function build7DayForecast(items: StudyItem[], now: Date = new Date()): ForecastDay[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const days: ForecastDay[] = [];

  for (let offset = 0; offset < 7; offset++) {
    const dayStart = startOfToday + offset * 86_400_000;
    const dayEnd = dayStart + 86_400_000;
    const d = new Date(dayStart);
    const dateKey = toLocalDateKey(d);
    let count = 0;

    for (const item of items) {
      if (item.fsrs.state === 0) continue;
      if (offset === 0) {
        if (item.fsrs.due < dayEnd) count++;
      } else if (item.fsrs.due >= dayStart && item.fsrs.due < dayEnd) {
        count++;
      }
    }

    days.push({
      dayLabel: offset === 0 ? 'Hôm nay' : `${dayNames[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`,
      dateKey,
      dueCount: count,
      isToday: offset === 0,
    });
  }

  return days;
}

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
