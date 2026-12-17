import { getTodayDateString } from './leitner';

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatar: string;
  role: string;
  dailyXp: number;
  totalXp: number;
  streakDays: number;
  isUser?: boolean;
  isAiBot?: boolean;
  recentActivity?: string;
  isOnline?: boolean;
}

const AI_RIVALS_KEY = 'wordbrick_ai_rivals_v4';

interface AiRivalStored {
  id: string;
  name: string;
  avatar: string;
  role: string;
  baseDailyXp: number;
  baseTotalXp: number;
  streakDays: number;
  lastDate: string;
  recentActivity?: string;
}

const BASE_RIVALS = [
  {
    id: 'rival_1',
    name: 'Leyla Məmmədova',
    avatar: '👩‍💻',
    role: 'Senior Data Analyst (Oxford C1)',
    baseDailyXp: 160,
    baseTotalXp: 2850,
    streakDays: 14,
    recentActivity: 'İndicə Kərpic laboratoriyasını tamamladı (+15 XP)',
  },
  {
    id: 'rival_2',
    name: 'Elvin Qasımov',
    avatar: '👨‍💼',
    role: 'BI & Power BI Developer',
    baseDailyXp: 120,
    baseTotalXp: 2120,
    streakDays: 9,
    recentActivity: 'Blitz oyununda 10 söz tapdı (+20 XP)',
  },
  {
    id: 'rival_3',
    name: 'Aysel Rəhimli',
    avatar: '👩‍🎓',
    role: 'IELTS 8.0 Namizədi (C1)',
    baseDailyXp: 95,
    baseTotalXp: 1840,
    streakDays: 19,
    recentActivity: 'Kölgələmə səs məşqini bitirdi (+10 XP)',
  },
  {
    id: 'rival_4',
    name: 'Tural Əliyev',
    avatar: '👨‍🔬',
    role: 'Data Engineer (Tech Vocabulary)',
    baseDailyXp: 75,
    baseTotalXp: 1420,
    streakDays: 6,
    recentActivity: '20 söz kartını təkrar etdi (+10 XP)',
  },
  {
    id: 'rival_5',
    name: 'Nigar Kərimova',
    avatar: '👩‍💼',
    role: 'Product Analytics Lead',
    baseDailyXp: 55,
    baseTotalXp: 980,
    streakDays: 4,
    recentActivity: 'Günün Sınağında 2 söz tamamladı (+10 XP)',
  },
  {
    id: 'rival_6',
    name: 'Murad Həsənov',
    avatar: '👨‍💻',
    role: 'SQL & Database Specialist',
    baseDailyXp: 40,
    baseTotalXp: 750,
    streakDays: 8,
    recentActivity: 'Audio dinləmə testini keçdi (+15 XP)',
  },
  {
    id: 'rival_7',
    name: 'Fidan Quliyeva',
    avatar: '👩‍🎨',
    role: 'Marketing Technologist',
    baseDailyXp: 25,
    baseTotalXp: 430,
    streakDays: 3,
    recentActivity: '5 yeni söz əlavə etdi (+5 XP)',
  },
];

export function getLeaderboardData(userDailyXp: number, userTotalXp: number, userStreak: number): LeaderboardEntry[] {
  const today = getTodayDateString();
  let rivals: AiRivalStored[] = [];

  try {
    const raw = localStorage.getItem(AI_RIVALS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        let dayChanged = false;
        rivals = parsed.map((r: any) => {
          if (r.lastDate !== today) {
            dayChanged = true;
            const variance = Math.floor(Math.random() * 25) - 10;
            return {
              ...r,
              baseDailyXp: Math.max(20, r.baseDailyXp + variance),
              baseTotalXp: r.baseTotalXp + r.baseDailyXp,
              lastDate: today,
            };
          }
          return r;
        });
        if (dayChanged) {
          localStorage.setItem(AI_RIVALS_KEY, JSON.stringify(rivals));
        }
      }
    }
  } catch (e) {
    console.debug('Leaderboard load error:', e);
  }

  if (rivals.length === 0) {
    rivals = BASE_RIVALS.map((r) => ({
      ...r,
      lastDate: today,
    }));
    try {
      localStorage.setItem(AI_RIVALS_KEY, JSON.stringify(rivals));
    } catch (e) {}
  }

  // Convert rivals to entries
  const rivalEntries: LeaderboardEntry[] = rivals.map((r, idx) => ({
    id: r.id,
    name: r.name,
    avatar: r.avatar,
    role: r.role,
    dailyXp: r.baseDailyXp,
    totalXp: r.baseTotalXp,
    streakDays: r.streakDays,
    recentActivity: r.recentActivity,
    isOnline: idx < 4,
    isAiBot: true,
    isUser: false,
  }));

  // Create User Entry
  const userEntry: LeaderboardEntry = {
    id: 'user_current',
    name: 'Siz (Tələbə)',
    avatar: '👑',
    role: 'Aktiv Öyrənən • Cari Profil',
    dailyXp: userDailyXp,
    totalXp: userTotalXp,
    streakDays: userStreak,
    recentActivity: 'Cari təlim sessiyası aktivdir',
    isOnline: true,
    isUser: true,
  };

  return [...rivalEntries, userEntry];
}

export function simulateRivalsProgress(): LeaderboardEntry[] {
  const today = getTodayDateString();
  let rivals: AiRivalStored[] = [];

  try {
    const raw = localStorage.getItem(AI_RIVALS_KEY);
    if (raw) {
      rivals = JSON.parse(raw);
    }
  } catch (e) {}

  if (!rivals || rivals.length === 0) {
    rivals = BASE_RIVALS.map((r) => ({ ...r, lastDate: today }));
  }

  const activities = [
    'Yeni kərpic cümlələr təsdiqləndi (+15 XP)',
    'Blitz oyununda sürətli cavab verdi (+20 XP)',
    'Kölgələmə səs analizində 90% nəticə göstərdi (+25 XP)',
    'Kart təkrarını tamamladı (+10 XP)',
    'Lüğətdən yeni söz dəstini öyrəndi (+15 XP)',
  ];

  // Randomly advance 1 or 2 rivals
  const pickCount = Math.random() > 0.5 ? 2 : 1;
  for (let i = 0; i < pickCount; i++) {
    const targetIdx = Math.floor(Math.random() * rivals.length);
    const addedXp = 10 + Math.floor(Math.random() * 15);
    rivals[targetIdx].baseDailyXp += addedXp;
    rivals[targetIdx].baseTotalXp += addedXp;
    rivals[targetIdx].recentActivity = activities[Math.floor(Math.random() * activities.length)];
  }

  try {
    localStorage.setItem(AI_RIVALS_KEY, JSON.stringify(rivals));
  } catch (e) {}

  return rivals.map((r) => ({
    id: r.id,
    name: r.name,
    avatar: r.avatar,
    role: r.role,
    dailyXp: r.baseDailyXp,
    totalXp: r.baseTotalXp,
    streakDays: r.streakDays,
    recentActivity: r.recentActivity,
    isUser: false,
  }));
}
