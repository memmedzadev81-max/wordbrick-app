import React, { useMemo, useState, useEffect } from 'react';
import { Calendar, Flame, Clock, CheckCircle2 } from 'lucide-react';
import { WordItem } from '../types';
import { UserStats } from '../utils/gamification';
import {
  buildActivityHeatmapDays,
  DailyActivityRecord,
  loadPomodoroStats,
} from '../utils/activityTracker';

interface ActivityHeatmapCardProps {
  words: WordItem[];
  userStats: UserStats;
}

const WEEKDAY_LABELS_AZ = ['B.e', 'Ç.a', 'Çər', 'C.a', 'Cüm', 'Şən', 'Baz'];

export const ActivityHeatmapCard: React.FC<ActivityHeatmapCardProps> = React.memo(({
  words,
  userStats,
}) => {
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const handleUpdate = () => setRefreshTick((t) => t + 1);
    window.addEventListener('wordbrick:activity-updated', handleUpdate);
    return () => window.removeEventListener('wordbrick:activity-updated', handleUpdate);
  }, []);

  const days = useMemo(
    () =>
      buildActivityHeatmapDays(
        words,
        userStats.dailyCompletedToday || 0,
        userStats.dailyXpEarnedToday || 0,
        18
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [words, userStats.dailyCompletedToday, userStats.dailyXpEarnedToday, refreshTick]
  );

  const pomodoroStats = useMemo(
    () => loadPomodoroStats(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refreshTick, userStats.xp]
  );

  const [selectedDay, setSelectedDay] = useState<DailyActivityRecord | null>(null);
  const inspectedDay = selectedDay || days[days.length - 1] || null;

  // Group into columns of 7 days each (18 weeks)
  const weeks = useMemo(() => {
    const cols: DailyActivityRecord[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      cols.push(days.slice(i, i + 7));
    }
    return cols;
  }, [days]);

  const { totalActiveDays, longestStreak, totalStudiedWords, totalFocusMins } = useMemo(() => {
    let active = 0;
    let maxStreak = 0;
    let curStreak = 0;
    let wordSum = 0;
    let minSum = 0;

    for (let i = 0; i < days.length; i++) {
      const isAct = days[i].wordsStudied > 0 || days[i].focusMinutes > 0;
      wordSum += days[i].wordsStudied;
      minSum += days[i].focusMinutes;
      if (isAct) {
        active++;
        curStreak++;
        if (curStreak > maxStreak) maxStreak = curStreak;
      } else {
        curStreak = 0;
      }
    }

    return {
      totalActiveDays: active,
      longestStreak: maxStreak,
      totalStudiedWords: wordSum,
      totalFocusMins: Math.max(minSum, pomodoroStats.totalFocusMinutes),
    };
  }, [days, pomodoroStats.totalFocusMinutes]);

  const getCellClass = (record: DailyActivityRecord) => {
    const score = record.wordsStudied + Math.floor(record.focusMinutes / 5);
    if (score === 0) return 'bg-slate-950 border-slate-800/80';
    if (score < 8) return 'bg-emerald-900/70 border-emerald-700/60';
    if (score < 16) return 'bg-emerald-600/80 border-emerald-500/70';
    return 'bg-emerald-400 border-emerald-300';
  };

  return (
    <section
      aria-label="Aktivlik Xəritəsi və Fokus Statistikası"
      className="bg-slate-900/90 rounded-2xl p-6 border border-slate-800 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-400 shrink-0" />
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Aktivlik Xəritəsi və Pomodoro Fokus İzləyicisi (Son 18 Həftə)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
            <span>Aktiv günlər: {totalActiveDays}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-400" /> Ən uzun zəncir: {longestStreak} gün
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400" /> Fokus vaxtı: {totalFocusMins} dəq
            </span>
            <span aria-hidden="true">·</span>
            <span>Təkrar həcmi: {totalStudiedWords} söz</span>
          </div>
        </div>

        {/* Explicit Accessible Intensity Legend (Text + Swatch, never color alone) */}
        <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
          <span>0</span>
          <span className="w-3 h-3 rounded-sm bg-slate-950 border border-slate-800" />
          <span>1–7</span>
          <span className="w-3 h-3 rounded-sm bg-emerald-900/70 border border-emerald-700/60" />
          <span>8–15</span>
          <span className="w-3 h-3 rounded-sm bg-emerald-600/80 border border-emerald-500/70" />
          <span>16+</span>
          <span className="w-3 h-3 rounded-sm bg-emerald-400 border border-emerald-300" />
        </div>
      </div>

      {/* Heatmap Matrix */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-start gap-2 min-w-full">
          <div className="grid grid-rows-7 gap-1.5 pr-1 text-[10px] text-slate-500 font-mono leading-3 pt-0.5 shrink-0">
            {WEEKDAY_LABELS_AZ.map((lbl, idx) => (
              <div key={lbl} className="h-3.5 flex items-center">
                {idx % 2 === 0 ? lbl : ''}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-1 justify-between">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                {week.map((day) => {
                  const isSelected = inspectedDay?.date === day.date;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      onMouseEnter={() => setSelectedDay(day)}
                      title={`${day.date}: ${day.wordsStudied} söz · ${day.focusMinutes} dəq fokus`}
                      className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-sm border transition-transform hover:scale-110 ${getCellClass(
                        day
                      )} ${isSelected ? 'ring-1 ring-white' : ''}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Day Readout */}
      {inspectedDay && (
        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 font-mono tabular-nums">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Tarix: {inspectedDay.date}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-slate-400">
            <span className="text-white">{inspectedDay.wordsStudied} söz təkrarlanıb</span>
            <span aria-hidden="true">·</span>
            <span>{inspectedDay.focusMinutes} dəq fokus taymeri</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-400">+{inspectedDay.xpEarned} XP</span>
          </div>
        </div>
      )}
    </section>
  );
});

ActivityHeatmapCard.displayName = 'ActivityHeatmapCard';
