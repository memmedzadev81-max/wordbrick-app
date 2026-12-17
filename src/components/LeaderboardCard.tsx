import React, { useState, useMemo, useCallback } from 'react';
import { 
  Trophy, 
  Crown, 
  Flame, 
  Zap, 
  Clock, 
  Sparkles, 
  Users,
  RefreshCw,
  TrendingUp,
  Activity,
  ArrowRight
} from 'lucide-react';
import { LearningMode } from '../types';
import { getLeaderboardData, simulateRivalsProgress, LeaderboardEntry } from '../utils/leaderboard';

interface LeaderboardCardProps {
  userDailyXp: number;
  userTotalXp: number;
  userStreak: number;
  onSelectMode: (mode: LearningMode) => void;
  onXpChange?: () => void;
}

export const LeaderboardCard: React.FC<LeaderboardCardProps> = React.memo(({
  userDailyXp,
  userTotalXp,
  userStreak,
  onSelectMode,
  onXpChange,
}) => {
  const [viewMode, setViewMode] = useState<'daily' | 'allTime'>('daily');
  const [isSimulating, setIsSimulating] = useState(false);
  const [rivalUpdateCount, setRivalUpdateCount] = useState(0);

  // Memoize localStorage read for AI rivals & user entry
  const entries = useMemo<LeaderboardEntry[]>(() => {
    void rivalUpdateCount;
    return getLeaderboardData(userDailyXp, userTotalXp, userStreak);
  }, [userDailyXp, userTotalXp, userStreak, rivalUpdateCount]);

  // Memoize sorted entries and rank calculations
  const { sortedEntries, userRank, rivalAboveUser, xpDifferenceToFirst, xpDifferenceToAbove, top3 } = useMemo(() => {
    const sorted = [...entries].sort((a, b) =>
      viewMode === 'daily' ? b.dailyXp - a.dailyXp : b.totalXp - a.totalXp
    );

    const uIdx = sorted.findIndex((e) => e.isUser);
    const uRank = uIdx >= 0 ? uIdx + 1 : sorted.length;
    const uEntry = sorted.find((e) => e.isUser);
    const firstEntry = sorted[0];
    const aboveEntry = uIdx > 0 ? sorted[uIdx - 1] : null;

    const diffFirst =
      firstEntry && !firstEntry.isUser
        ? viewMode === 'daily'
          ? firstEntry.dailyXp - (uEntry?.dailyXp || 0)
          : firstEntry.totalXp - (uEntry?.totalXp || 0)
        : 0;

    const diffAbove = aboveEntry
      ? viewMode === 'daily'
        ? aboveEntry.dailyXp - (uEntry?.dailyXp || 0)
        : aboveEntry.totalXp - (uEntry?.totalXp || 0)
      : 0;

    return {
      sortedEntries: sorted,
      userRank: uRank,
      rivalAboveUser: aboveEntry,
      xpDifferenceToFirst: diffFirst,
      xpDifferenceToAbove: diffAbove,
      top3: sorted.slice(0, 3),
    };
  }, [entries, viewMode]);

  const handleSimulateRivals = useCallback(() => {
    setIsSimulating(true);
    setTimeout(() => {
      simulateRivalsProgress();
      setRivalUpdateCount((prev) => prev + 1);
      setIsSimulating(false);
      if (onXpChange) onXpChange();
    }, 400);
  }, [onXpChange]);

  return (
    <div className="bg-gradient-to-b from-slate-800/95 to-slate-900 rounded-2xl p-6 sm:p-7 border border-amber-500/40 shadow-2xl space-y-6 relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute top-0 right-1/4 w-48 h-48 bg-amber-500/5 rounded-full pointer-events-none blur-3xl" />

      {/* Header with Title, Mode Switcher & Simulate Button */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700/60 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-sm shadow-orange-500/20">
              Qızıl Liqa • Virtual Rəqiblər
            </span>
            <span className="text-xs text-slate-400 flex items-center gap-1 font-mono">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Günün liqası aktivdir</span>
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-400" />
            <span>Liderlər Cədvəli (Leaderboard)</span>
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            Süni intellekt tərəfindən idarə olunan virtual öyrənənlərlə yarışın, günün XP-sini müqayisə edin və reytinqdə yüksəlin.
          </p>
        </div>

        {/* View Mode Toggle and Simulate Action */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleSimulateRivals}
            disabled={isSimulating}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-all active:scale-95 disabled:opacity-50"
            title="Süni intellekt rəqiblərinin aktivliyini simulyasiya edin"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${isSimulating ? 'animate-spin' : ''}`} />
            <span>Rəqibləri Canlandır</span>
          </button>

          <div className="flex items-center rounded-xl bg-slate-900 p-1 border border-slate-800">
            <button
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'daily'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Bugünlük XP
            </button>
            <button
              onClick={() => setViewMode('allTime')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'allTime'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Bütün Vaxtlar
            </button>
          </div>
        </div>
      </div>

      {/* Top 3 Podium Stand Visualization */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 max-w-lg mx-auto pt-4 pb-2 items-end">
        {/* 2nd Place */}
        {top3[1] && (
          <div className="flex flex-col items-center text-center">
            <div className="text-2xl mb-1">{top3[1].avatar}</div>
            <div className="text-xs font-extrabold text-slate-200 truncate max-w-[90px] sm:max-w-[120px]">
              {top3[1].name}
            </div>
            <div className="text-[11px] font-mono font-bold text-slate-400 mt-0.5">
              {viewMode === 'daily' ? `${top3[1].dailyXp} XP` : `${top3[1].totalXp} XP`}
            </div>

            <div className="w-full mt-2 pt-4 pb-3 rounded-t-xl bg-gradient-to-t from-slate-800 to-slate-700/80 border-t border-x border-slate-600 flex flex-col items-center shadow-lg h-24 justify-center">
              <span className="text-xl font-black text-slate-300">2</span>
              <span className="text-[10px] font-bold text-slate-400">GÜMÜŞ</span>
            </div>
          </div>
        )}

        {/* 1st Place (Elevated Center Podium) */}
        {top3[0] && (
          <div className="flex flex-col items-center text-center -mt-4">
            <Crown className="w-6 h-6 text-amber-400 animate-bounce mb-0.5" />
            <div className="text-3xl mb-1">{top3[0].avatar}</div>
            <div className="text-xs sm:text-sm font-black text-amber-300 truncate max-w-[100px] sm:max-w-[140px]">
              {top3[0].name}
            </div>
            <div className="text-xs font-mono font-extrabold text-amber-400 mt-0.5">
              {viewMode === 'daily' ? `${top3[0].dailyXp} XP` : `${top3[0].totalXp} XP`}
            </div>

            <div className="w-full mt-2 pt-6 pb-4 rounded-t-2xl bg-gradient-to-t from-amber-500/30 to-amber-500/20 border-t-2 border-x-2 border-amber-400 flex flex-col items-center shadow-xl shadow-amber-500/10 h-32 justify-center">
              <span className="text-2xl font-black text-amber-300">1</span>
              <span className="text-[10px] font-black text-amber-400 tracking-wider">LİDER</span>
            </div>
          </div>
        )}

        {/* 3rd Place */}
        {top3[2] && (
          <div className="flex flex-col items-center text-center">
            <div className="text-2xl mb-1">{top3[2].avatar}</div>
            <div className="text-xs font-extrabold text-slate-200 truncate max-w-[90px] sm:max-w-[120px]">
              {top3[2].name}
            </div>
            <div className="text-[11px] font-mono font-bold text-slate-400 mt-0.5">
              {viewMode === 'daily' ? `${top3[2].dailyXp} XP` : `${top3[2].totalXp} XP`}
            </div>

            <div className="w-full mt-2 pt-4 pb-2 rounded-t-xl bg-gradient-to-t from-slate-800 to-amber-900/40 border-t border-x border-amber-700/60 flex flex-col items-center shadow-lg h-20 justify-center">
              <span className="text-xl font-black text-amber-500">3</span>
              <span className="text-[10px] font-bold text-amber-600">BÜRÜNC</span>
            </div>
          </div>
        )}
      </div>

      {/* User Current Rank Banner */}
      <div className="bg-slate-900/90 rounded-2xl p-4 sm:p-5 border border-slate-700/80 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-slate-950 flex items-center justify-center font-black text-lg shadow-md shadow-amber-500/30 shrink-0">
            #{userRank}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-white text-base">Sizin Mövqeyiniz: #{userRank}</span>
              {userRank <= 3 ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Liderlik Kürsüsü 🏆
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  Aktiv Rəqabət ⚡
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              {userRank === 1
                ? '🏆 Möhtəşəm! Hazırda 1-ci yerdəsiniz və Qızıl Liqanın birincisisiniz!'
                : userRank <= 3
                ? `🌟 Əla nəticə! 1-ci yerə çatmaq üçün daha ${Math.max(1, xpDifferenceToFirst)} XP qazanmalısınız.`
                : rivalAboveUser
                ? `⚡ Növbəti rəqibi (${rivalAboveUser.name}) keçmək üçün cəmi ${Math.max(1, xpDifferenceToAbove)} XP lazımdır!`
                : `⚡ 1-ci yerə çatmaq üçün daha ${Math.max(1, xpDifferenceToFirst)} XP lazımdır.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => onSelectMode('blitz')}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all active:scale-95 shadow-md shadow-amber-500/20 whitespace-nowrap"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>Blitz ilə XP Qazan</span>
          </button>

          <button
            onClick={() => onSelectMode('cards')}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 transition-all active:scale-95 whitespace-nowrap"
          >
            <span>Kart Təkrarı</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Complete Leaderboard List */}
      <div className="bg-slate-900/60 rounded-2xl border border-slate-800 overflow-hidden divide-y divide-slate-800/80">
        {sortedEntries.map((entry, index) => {
          const rank = index + 1;
          const isUser = entry.isUser;

          return (
            <div
              key={entry.id}
              className={`p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-colors ${
                isUser
                  ? 'bg-amber-500/15 border-l-4 border-l-amber-500 shadow-sm'
                  : 'hover:bg-slate-800/40'
              }`}
            >
              {/* Rank & User Info */}
              <div className="flex items-center gap-3 min-w-0">
                {/* Rank Badge */}
                <div className="w-7 text-center font-black font-mono text-sm shrink-0">
                  {rank === 1 ? (
                    <span className="text-xl">🥇</span>
                  ) : rank === 2 ? (
                    <span className="text-xl">🥈</span>
                  ) : rank === 3 ? (
                    <span className="text-xl">🥉</span>
                  ) : (
                    <span className="text-slate-500">#{rank}</span>
                  )}
                </div>

                {/* Avatar with status indicator */}
                <div className="relative shrink-0">
                  <div className="text-2xl">{entry.avatar}</div>
                </div>

                {/* Name & Role */}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`font-bold text-sm truncate ${isUser ? 'text-amber-400 font-extrabold' : 'text-white'}`}>
                      {entry.name}
                    </span>
                    {isUser ? (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-amber-500 text-slate-950 shrink-0">
                        Siz
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-slate-400 border border-slate-700/80 shrink-0">
                        🤖 AI
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 block truncate">
                    {entry.role}
                  </span>
                  {entry.recentActivity && (
                    <span className="text-[10px] text-slate-500 truncate hidden sm:block mt-0.5">
                      {entry.recentActivity}
                    </span>
                  )}
                </div>
              </div>

              {/* Stats: Streak & XP */}
              <div className="flex items-center gap-4 text-right shrink-0">
                <div className="hidden sm:flex items-center gap-1 text-xs text-orange-400 font-semibold font-mono">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  <span>{entry.streakDays}g</span>
                </div>

                <div>
                  <div className="font-extrabold text-sm sm:text-base font-mono text-white">
                    {viewMode === 'daily' ? `${entry.dailyXp} XP` : `${entry.totalXp} XP`}
                  </div>
                  <span className="text-[10px] text-slate-500 uppercase font-semibold">
                    {viewMode === 'daily' ? 'Bugünlük' : 'Ümumi'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
