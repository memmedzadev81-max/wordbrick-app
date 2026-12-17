import { WordItem } from '../types';
import { addDaysToDate, getTodayDateString } from './leitner';
import { UserStats } from './gamification';

export type StudyPaceMode = 'light' | 'recommended' | 'intensive';

export interface HistoricalProgressSnapshot {
  avgDailyCompleted7d: number;
  activeDays7d: number;
  recentMomentumDelta: number; // difference between last 3 days avg and previous 4 days avg
  historicalAccuracy: number; // 0..100
  retentionRate: number; // % of words in Box 4-5
  unseenWords: WordItem[];
  box1RelearnWords: WordItem[];
  dueReviewWords: WordItem[];
  tomorrowLoadCount: number;
}

export interface SuggestedGoalNumbers {
  pace: StudyPaceMode;
  newWordsTarget: number;
  reviewsTarget: number;
  totalTarget: number;
  estimatedMinutes: number;
  focusStrategy: 'retention_first' | 'balanced_growth' | 'accelerated_expansion';
  strategyLabel: string;
  rationale: string;
}

export interface PersistedDailyGoalPlan {
  dateStr: string;
  pace: StudyPaceMode;
  customNewTarget?: number;
  customReviewTarget?: number;
  baselineUnseenIds: number[];
  baselineDueIds: number[];
}

const HISTORY_STORAGE_KEY = 'wordbrick_7day_learned_history_v1';
const DAILY_PLAN_STORAGE_KEY = 'wordbrick_daily_study_goals_v1';

/**
 * Reads the 7-day learning history from localStorage (shared with LearnedWordsChart)
 */
export function read7DayHistory(
  words: WordItem[],
  todayCompleted: number,
  todayStr: string
): { avgDailyCompleted7d: number; activeDays7d: number; recentMomentumDelta: number } {
  let stored: Record<string, { learned: number; mastered: number }> = {};
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        stored = parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const box2PlusCount = words.filter((w) => w.box >= 2).length;
  const todayParts = todayStr.split('-').map(Number);
  const baseDate =
    todayParts.length === 3 && !todayParts.some(isNaN)
      ? new Date(todayParts[0], todayParts[1] - 1, todayParts[2])
      : new Date();

  const dailyCounts: number[] = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const ds = `${y}-${m}-${day}`;

    if (i === 0) {
      const val = Math.max(todayCompleted, stored[ds]?.learned ?? 0);
      dailyCounts.push(val);
    } else if (stored[ds] !== undefined) {
      dailyCounts.push(stored[ds].learned);
    } else {
      const seedMultiplier = [0.85, 1.2, 0.7, 1.4, 0.9, 1.1][i - 1] || 1;
      const fallbackVal =
        box2PlusCount > 0
          ? Math.min(25, Math.max(4, Math.round((box2PlusCount / 8) * seedMultiplier)))
          : 0;
      dailyCounts.push(fallbackVal);
    }
  }

  const sum7 = dailyCounts.reduce((acc, n) => acc + n, 0);
  const avgDailyCompleted7d = Math.round(sum7 / 7);
  const activeDays7d = dailyCounts.filter((n) => n > 0).length;

  const prev4Avg = (dailyCounts[0] + dailyCounts[1] + dailyCounts[2] + dailyCounts[3]) / 4;
  const recent3Avg = (dailyCounts[4] + dailyCounts[5] + dailyCounts[6]) / 3;
  const recentMomentumDelta = Math.round(recent3Avg - prev4Avg);

  return {
    avgDailyCompleted7d,
    activeDays7d,
    recentMomentumDelta,
  };
}

/**
 * Builds a complete snapshot of the user's historical & current vocabulary state
 */
export function buildHistoricalSnapshot(
  words: WordItem[],
  userStats: UserStats,
  explicitTodayStr?: string
): HistoricalProgressSnapshot {
  const todayStr = explicitTodayStr || getTodayDateString();
  const tomorrowStr = addDaysToDate(todayStr, 1);

  const unseenWords: WordItem[] = [];
  const box1RelearnWords: WordItem[] = [];
  const dueReviewWords: WordItem[] = [];
  let masteredCount = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let tomorrowLoadCount = 0;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const c = w.correct || 0;
    const wr = w.wrong || 0;
    totalCorrect += c;
    totalWrong += wr;

    if (w.box >= 4) {
      masteredCount++;
    }
    if (w.next_review === tomorrowStr) {
      tomorrowLoadCount++;
    }

    const isUnseen = w.box === 1 && c === 0 && wr === 0;
    if (isUnseen) {
      unseenWords.push(w);
    } else if (w.next_review <= todayStr) {
      dueReviewWords.push(w);
      if (w.box === 1) {
        box1RelearnWords.push(w);
      }
    } else if (w.box === 1) {
      box1RelearnWords.push(w);
    }
  }

  // Sort due reviews by priority: higher mistakes first, then lower box
  dueReviewWords.sort((a, b) => {
    const wrongDiff = (b.wrong || 0) - (a.wrong || 0);
    if (wrongDiff !== 0) return wrongDiff;
    return a.box - b.box;
  });

  const totalAttempts = totalCorrect + totalWrong;
  const historicalAccuracy =
    totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 80;
  const retentionRate =
    words.length > 0 ? Math.round((masteredCount / words.length) * 100) : 0;

  const { avgDailyCompleted7d, activeDays7d, recentMomentumDelta } = read7DayHistory(
    words,
    userStats.dailyCompletedToday || 0,
    todayStr
  );

  return {
    avgDailyCompleted7d,
    activeDays7d,
    recentMomentumDelta,
    historicalAccuracy,
    retentionRate,
    unseenWords,
    box1RelearnWords,
    dueReviewWords,
    tomorrowLoadCount,
  };
}

/**
 * Calculates concrete suggested New Words + Reviews targets based on historical velocity,
 * accuracy, due queue backlog, tomorrow's forecasted spike, and streak consistency.
 */
export function computeSuggestedStudyGoals(
  snapshot: HistoricalProgressSnapshot,
  streakDays: number,
  pace: StudyPaceMode = 'recommended'
): SuggestedGoalNumbers {
  const {
    avgDailyCompleted7d,
    historicalAccuracy,
    unseenWords,
    box1RelearnWords,
    dueReviewWords,
    tomorrowLoadCount,
  } = snapshot;

  // Base daily capacity anchored to historical 7-day average (clamped to sensible range 10..32)
  const historicalCapacity = Math.max(10, Math.min(32, avgDailyCompleted7d || 14));
  const dueBacklog = dueReviewWords.length;
  const availableNewPool = unseenWords.length + box1RelearnWords.length;

  let baseNew = 5;
  let baseReviews = 10;
  let focusStrategy: SuggestedGoalNumbers['focusStrategy'] = 'balanced_growth';
  let strategyLabel = 'Optimal Yaddaş və İnkişaf Balansı';
  let rationale = '';

  if (dueBacklog >= 14 || historicalAccuracy < 68) {
    // Retention-first mode: protect against forgetting curve overload
    focusStrategy = 'retention_first';
    strategyLabel = 'Yaddaşı Möhkəmləndirmə Prioriteti';
    baseReviews = Math.min(28, Math.max(10, Math.min(dueBacklog, Math.round(historicalCapacity * 0.85))));
    baseNew = availableNewPool > 0 ? Math.min(availableNewPool, historicalAccuracy < 65 ? 2 : 3) : 2;
    rationale =
      historicalAccuracy < 68
        ? `Tarixi dəqiqlik (%${historicalAccuracy}) aşağı olduğu üçün yeni söz yükü azaldılıb, mövcud kartların təkrarına üstünlük verilir.`
        : `Növbədə ${dueBacklog} vaxtı çatmış kart olduğu üçün əvvəlcə yığılmış təkrarları təmizləmək tövsiyə olunur.`;
  } else if (historicalAccuracy >= 82 && dueBacklog <= 7 && streakDays >= 2) {
    // Accelerated vocabulary expansion
    focusStrategy = 'accelerated_expansion';
    strategyLabel = 'Sürətli Lüğət Genişləndirmə Rejimi';
    const rawNew = tomorrowLoadCount > 12 ? 5 : Math.max(6, Math.round(historicalCapacity * 0.42));
    baseNew = availableNewPool > 0 ? Math.min(availableNewPool, Math.min(12, rawNew)) : 6;
    baseReviews = Math.max(6, dueBacklog > 0 ? dueBacklog + 2 : Math.round(historicalCapacity * 0.55));
    rationale = `Yüksək tarixi dəqiqlik (%${historicalAccuracy}) və sabit ${streakDays} günlük ardıcıllıq sayəsində yeni söz kvotası artırılıb.`;
  } else {
    // Balanced Leitner progression
    focusStrategy = 'balanced_growth';
    strategyLabel = 'Optimal Yaddaş və İnkişaf Balansı';
    const rawNew = Math.max(4, Math.min(8, Math.round(historicalCapacity * 0.32)));
    baseNew = availableNewPool > 0 ? Math.min(availableNewPool, rawNew) : 4;
    baseReviews = Math.max(
      6,
      dueBacklog > 0
        ? Math.min(22, Math.max(dueBacklog, Math.round(historicalCapacity * 0.68)))
        : Math.round(historicalCapacity * 0.65)
    );
    rationale = `Son 7 günlük orta tempinizə (${avgDailyCompleted7d} söz/gün) və %${historicalAccuracy} dəqiqliyə əsasən hesablanıb.`;
  }

  // Scale by selected pace mode
  const paceMultiplier = pace === 'light' ? 0.68 : pace === 'intensive' ? 1.38 : 1;
  const newWordsTarget = Math.max(1, Math.min(25, Math.round(baseNew * paceMultiplier)));
  const reviewsTarget = Math.max(3, Math.min(45, Math.round(baseReviews * paceMultiplier)));
  const totalTarget = newWordsTarget + reviewsTarget;

  // Estimate study duration (~55s per new word + ~32s per review card)
  const estimatedMinutes = Math.max(
    3,
    Math.round((newWordsTarget * 55 + reviewsTarget * 32) / 60)
  );

  return {
    pace,
    newWordsTarget,
    reviewsTarget,
    totalTarget,
    estimatedMinutes,
    focusStrategy,
    strategyLabel,
    rationale,
  };
}

export function loadOrInitDailyGoalPlan(
  todayStr: string,
  unseenIds: number[],
  dueIds: number[]
): PersistedDailyGoalPlan {
  try {
    const raw = localStorage.getItem(DAILY_PLAN_STORAGE_KEY);
    if (raw) {
      const parsed: PersistedDailyGoalPlan = JSON.parse(raw);
      if (parsed && parsed.dateStr === todayStr) {
        return parsed;
      }
    }
  } catch {
    // Ignore parse error
  }

  const fresh: PersistedDailyGoalPlan = {
    dateStr: todayStr,
    pace: 'recommended',
    baselineUnseenIds: unseenIds,
    baselineDueIds: dueIds,
  };
  saveDailyGoalPlan(fresh);
  return fresh;
}

export function saveDailyGoalPlan(plan: PersistedDailyGoalPlan): void {
  try {
    localStorage.setItem(DAILY_PLAN_STORAGE_KEY, JSON.stringify(plan));
  } catch {
    // Ignore quota error
  }
}
