// Gamification, XP, Levels and Badges
import { getTodayDateString } from './leitner';

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface UserStats {
  xp: number;
  level: number;
  dailyGoalTarget: number;
  dailyCompletedToday: number;
  dailyXpEarnedToday: number;
  lastActiveDate: string;
  streakDays: number;
  badges: Badge[];
}

const DEFAULT_BADGES: Badge[] = [
  {
    id: 'first_step',
    name: 'İlk Addım',
    description: 'İlk söz kartını uğurla təkrar edin',
    icon: '🌱',
    unlocked: false,
  },
  {
    id: 'brick_architect',
    name: 'Kərpic Memarı',
    description: '3 pilləli kərpic cümlə laboratoriyasını tamamlayın',
    icon: '🧱',
    unlocked: false,
  },
  {
    id: 'shadow_master',
    name: 'Kölgə Ustası',
    description: 'Kölgələmə məşqində 85%+ tələffüz dəqiqliyi əldə edin',
    icon: '🎙️',
    unlocked: false,
  },
  {
    id: 'daily_champion',
    name: 'Günün Qəhrəmanı',
    description: 'Gündəlik təkrar hədəfinizi 100% tamamlayın',
    icon: '⚡',
    unlocked: false,
  },
  {
    id: 'data_expert',
    name: 'Data Eksperti',
    description: 'Analitika və SQL kateqoriyasından 10+ sözü Box 4-5-ə çatdırın',
    icon: '📊',
    unlocked: false,
  },
  {
    id: 'streak_legend',
    name: '7 Günlük İradə',
    description: '7 gün fasiləsiz gündəlik öyrənmə zənciri qurun',
    icon: '🔥',
    unlocked: false,
  },
];

const STATS_KEY = 'wordbrick_user_stats_v3';

export function loadUserStats(): UserStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const today = getTodayDateString();
      let needsSave = false;

      if (!Array.isArray(parsed.badges)) {
        parsed.badges = DEFAULT_BADGES.map((b) => ({ ...b }));
        needsSave = true;
      }

      // Reset daily stats if day changed
      if (parsed.lastActiveDate !== today) {
        parsed.dailyCompletedToday = 0;
        parsed.dailyXpEarnedToday = 0;
        parsed.lastActiveDate = today;
        needsSave = true;
      }
      if (parsed.dailyXpEarnedToday === undefined) {
        parsed.dailyXpEarnedToday = 0;
        needsSave = true;
      }

      if (needsSave) {
        saveUserStats(parsed);
      }
      return parsed;
    }
  } catch (e) {
    console.debug('Failed to load user stats:', e);
  }

  return {
    xp: 0,
    level: 1,
    dailyGoalTarget: 20,
    dailyCompletedToday: 0,
    dailyXpEarnedToday: 0,
    lastActiveDate: getTodayDateString(),
    streakDays: 1,
    badges: DEFAULT_BADGES.map((b) => ({ ...b })),
  };
}

export function saveUserStats(stats: UserStats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch (e) {
    console.debug('Failed to save user stats:', e);
  }
}

export function addXP(amount: number, onBadgeUnlock?: (badge: Badge) => void): { stats: UserStats; leveledUp: boolean } {
  const current = loadUserStats();
  const oldLevel = Math.floor(current.xp / 100) + 1;
  const newXP = current.xp + amount;
  const newLevel = Math.floor(newXP / 100) + 1;
  const leveledUp = newLevel > oldLevel;

  current.xp = newXP;
  current.level = newLevel;
  current.dailyCompletedToday = (current.dailyCompletedToday || 0) + 1;
  current.dailyXpEarnedToday = (current.dailyXpEarnedToday || 0) + amount;

  // Check daily goal badge
  if (current.dailyCompletedToday >= current.dailyGoalTarget) {
    const b = current.badges.find((b) => b.id === 'daily_champion');
    if (b && !b.unlocked) {
      b.unlocked = true;
      b.unlockedAt = new Date().toISOString();
      if (onBadgeUnlock) onBadgeUnlock(b);
    }
  }

  saveUserStats(current);
  return { stats: current, leveledUp };
}

export function unlockBadge(badgeId: string): Badge | null {
  const current = loadUserStats();
  const b = current.badges.find((item) => item.id === badgeId);
  if (b && !b.unlocked) {
    b.unlocked = true;
    b.unlockedAt = new Date().toISOString();
    saveUserStats(current);
    return b;
  }
  return null;
}
